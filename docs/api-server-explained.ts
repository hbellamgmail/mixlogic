// ================================================================
// apps/api/src/index.ts — API server entry point
// ================================================================

import { Hono } from 'hono';
import { createServer } from 'node:http';
import { trpcServer } from '@hono/trpc-server';
import { WebSocketServer } from 'ws';
import { appRouter } from './router';    // your tRPC router
import { createContext } from './context';
import { setupRealtimeHandler } from './realtime';
import { redis } from '@your-app/db';

// 1. Create Hono app (the HTTP server)
const app = new Hono();

// Health check — ECS Fargate uses this to know your server is alive
app.get('/health', (c) => c.json({ status: 'ok' }));

// 2. Mount tRPC on Hono — all your API endpoints live here
app.use('/trpc/*', trpcServer({
  router: appRouter,
  createContext,   // injects DB connection, tenant info, auth
}));

// 3. Create raw HTTP server from Hono (needed for WebSocket upgrade)
const server = createServer(app.fetch);

// 4. Attach WebSocket server to the same HTTP server
const wss = new WebSocketServer({ server, path: '/ws' });
setupRealtimeHandler(wss);

// 5. Start listening
server.listen(3000, () => {
  console.log('API server running on :3000');
});


// ================================================================
// apps/api/src/router.ts — tRPC router (your API definition)
// ================================================================

import { initTRPC } from '@trpc/server';
import { z } from 'zod';
import type { Context } from './context';
import { db } from '@your-app/db';
import { tickets, trucks, plants } from '@your-app/db/schema';
import { eq, and } from 'drizzle-orm';
import { redis } from '@your-app/db';

const t = initTRPC.context<Context>().create();

export const appRouter = t.router({

  // ---- Tickets ----
  
  // Get today's tickets for this tenant
  tickets: t.router({
    listToday: t.procedure.query(async ({ ctx }) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      return db.select()
        .from(tickets)
        .where(
          and(
            eq(tickets.tenantId, ctx.tenantId),
            // scheduledTime >= today
          )
        );
      // Return type is automatically inferred — frontend knows the exact shape
    }),

    getById: t.procedure
      .input(z.object({ ticketId: z.string() }))
      .query(async ({ ctx, input }) => {
        return db.select()
          .from(tickets)
          .where(
            and(
              eq(tickets.tenantId, ctx.tenantId),
              eq(tickets.id, input.ticketId),
            )
          )
          .then(rows => rows[0] ?? null);
      }),
  }),

  // ---- Trucks ----

  // Get ALL trucks' live positions — reads from Redis (fast), not PostgreSQL
  trucks: t.router({
    listLive: t.procedure.query(async ({ ctx }) => {
      // Redis stores truck positions as hash: truck:{tenantId}:{truckId}
      const keys = await redis.keys(`truck:${ctx.tenantId}:*`);
      const trucks = await Promise.all(
        keys.map(async (key) => {
          const data = await redis.hgetall(key);
          return {
            id: data.id,
            lat: parseFloat(data.lat),
            lng: parseFloat(data.lng),
            speed: parseFloat(data.speed),
            status: data.status,
            currentTicketId: data.currentTicketId || null,
            drumTimeMin: parseInt(data.drumTimeMin) || 0,
            lastUpdate: new Date(data.lastUpdate),
          };
        })
      );
      return trucks;
    }),
  }),

  // ---- Plants ----

  plants: t.router({
    listStatus: t.procedure.query(async ({ ctx }) => {
      // Also from Redis for real-time silo levels
      const keys = await redis.keys(`plant:${ctx.tenantId}:*`);
      const plants = await Promise.all(
        keys.map(async (key) => {
          const data = await redis.hgetall(key);
          return {
            id: data.id,
            name: data.name,
            status: data.status,
            cementSiloPct: parseFloat(data.cementSiloPct),
            batchQueueCount: parseInt(data.batchQueueCount),
          };
        })
      );
      return plants;
    }),
  }),

  // ---- Copilot ----

  copilot: t.router({
    // Get pending suggestions for the dispatcher
    pendingSuggestions: t.procedure.query(async ({ ctx }) => {
      return db.select()
        .from(/* copilotSuggestions table */)
        .where(
          and(
            eq(/* tenantId */, ctx.tenantId),
            eq(/* dispatcherResponse */, 'pending'),
          )
        );
    }),

    // Dispatcher responds to a suggestion
    respondToSuggestion: t.procedure
      .input(z.object({
        suggestionId: z.string(),
        response: z.enum(['accepted', 'modified', 'ignored']),
        modification: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        // 1. Update the suggestion record
        // 2. If accepted, execute the suggested action
        //    (e.g. reassign truck, create order)
        // 3. Log to decision_log for training data
        // 4. Publish event so dashboard updates
      }),
  }),

  // ---- Customer Tracking (public, no auth needed) ----

  tracking: t.router({
    getTicketTracking: t.procedure
      .input(z.object({ trackingCode: z.string() }))
      .query(async ({ input }) => {
        // Look up ticket by tracking code
        // Return: truck lat/lng, ETA, status
        // This is what the customer sees on their phone
        // No tenant auth needed — tracking code is the auth
      }),
  }),
});

export type AppRouter = typeof appRouter;
// ^ This type is imported by the frontend — that's how tRPC is type-safe


// ================================================================
// apps/api/src/realtime.ts — WebSocket handler
// ================================================================

import { WebSocketServer, WebSocket } from 'ws';
import { redis } from '@your-app/db';

interface ConnectedClient {
  ws: WebSocket;
  tenantId: string;
  role: 'dispatcher' | 'customer' | 'gm';
  subscribedTrucks: Set<string>;   // which truck IDs they care about
}

const clients = new Map<string, ConnectedClient>();

export function setupRealtimeHandler(wss: WebSocketServer) {
  
  // When a browser connects via WebSocket
  wss.on('connection', (ws, req) => {
    const clientId = crypto.randomUUID();
    
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      
      // Client tells us who they are and what they want
      if (msg.type === 'subscribe') {
        clients.set(clientId, {
          ws,
          tenantId: msg.tenantId,
          role: msg.role,
          subscribedTrucks: new Set(msg.truckIds ?? []),
        });
      }
    });

    ws.on('close', () => {
      clients.delete(clientId);
    });
  });

  // Listen for events from the Worker via Redis pub/sub
  const subscriber = redis.duplicate();
  subscriber.subscribe('truck_update', 'copilot_alert', 'plant_update');

  subscriber.on('message', (channel, message) => {
    const event = JSON.parse(message);
    
    // Push to relevant connected clients
    for (const [, client] of clients) {
      // Only send to clients of the same tenant
      if (client.tenantId !== event.tenantId) continue;

      if (channel === 'truck_update') {
        // Only if dispatcher subscribed to this truck, or if 'all'
        if (client.role === 'dispatcher') {
          client.ws.send(JSON.stringify({
            type: 'truck_position',
            data: event,
          }));
        }
        // If customer tracking this specific truck
        if (client.role === 'customer' && 
            client.subscribedTrucks.has(event.truckId)) {
          client.ws.send(JSON.stringify({
            type: 'truck_position',
            data: { lat: event.lat, lng: event.lng, eta: event.eta },
          }));
        }
      }

      if (channel === 'copilot_alert' && client.role === 'dispatcher') {
        client.ws.send(JSON.stringify({
          type: 'copilot_alert',
          data: event,
        }));
      }

      if (channel === 'plant_update' && client.role === 'dispatcher') {
        client.ws.send(JSON.stringify({
          type: 'plant_status',
          data: event,
        }));
      }
    }
  });
}


// ================================================================
// apps/web/src/pages/DispatcherApp.tsx — Frontend consuming the API
// ================================================================

// In the React frontend, calling the API looks like this:

/*
import { trpc } from '../utils/trpc';  // auto-generated from AppRouter type

function DispatcherApp() {
  // HTTP query — loads once, then auto-refreshes
  const tickets = trpc.tickets.listToday.useQuery();
  
  // HTTP query — live truck data (initial load)
  const trucks = trpc.trucks.listLive.useQuery(undefined, {
    refetchInterval: 30_000, // fallback: re-fetch every 30s
  });

  // HTTP query — copilot suggestions
  const suggestions = trpc.copilot.pendingSuggestions.useQuery();

  // Mutation — respond to copilot suggestion
  const respond = trpc.copilot.respondToSuggestion.useMutation();

  // WebSocket — real-time truck position updates
  useEffect(() => {
    const ws = new WebSocket('wss://api.yourapp.com/ws');
    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'subscribe',
        tenantId: currentUser.tenantId,
        role: 'dispatcher',
      }));
    };
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'truck_position') {
        // Update truck on map in real-time
        // (update React state or invalidate trpc query cache)
      }
      if (msg.type === 'copilot_alert') {
        // Show new alert in the "Needs attention" panel
      }
    };
    return () => ws.close();
  }, []);

  // When dispatcher clicks "Accept" on a copilot suggestion:
  const handleAccept = (suggestionId: string) => {
    respond.mutate({
      suggestionId,
      response: 'accepted',
    });
    // ^ fully type-safe: TypeScript knows exactly what fields are needed
    //   because it's inferred from the tRPC router definition
  };
}
*/


// ================================================================
// How it all connects — the real-time data flow
// ================================================================

/*
1. Worker polls GPS every 30s
   → gets Truck 12 position: lat 41.23, lng -73.45
   → writes to Redis: HSET truck:tenant1:T12 lat 41.23 lng -73.45 ...
   → publishes to Redis: PUBLISH truck_update {tenantId: "tenant1", truckId: "T12", lat: 41.23, ...}

2. API server's Redis subscriber receives the message
   → loops through connected WebSocket clients
   → finds all dispatchers for tenant1
   → sends JSON to their browser: { type: "truck_position", data: {...} }

3. Dispatcher's React app receives WebSocket message
   → updates truck position on Mapbox map (smooth animation)
   → whole flow: ~100-300ms from GPS poll to map update

4. Meanwhile, Copilot engine (inside API server) also evaluates:
   → "Truck 12 has been at_site for 23 min, that's above threshold"
   → creates CopilotSuggestion in PostgreSQL
   → publishes to Redis: PUBLISH copilot_alert {...}
   → dispatcher sees alert appear in their "Needs attention" panel

5. Dispatcher clicks "Accept" on the suggestion
   → browser calls tRPC mutation: copilot.respondToSuggestion
   → API server records the response in PostgreSQL (decision_log)
   → executes the suggested action (e.g. reassign truck)
   → this is your AI training data accumulating
*/
