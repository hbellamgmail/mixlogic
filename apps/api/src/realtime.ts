import type { ServerType } from "@hono/node-server";
import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";

import { nudgeBus } from "./lib/event-bus";
import type { ApiRuntimeState } from "./state";

interface ConnectedClient {
  ws: WebSocket;
  tenantId: string;
  role: "dispatcher" | "customer" | "gm" | "admin";
  subscribedTrucks: Set<string>;
}

interface SubscribeMessage {
  type: "subscribe";
  tenantId: string;
  role: ConnectedClient["role"];
  truckIds?: string[];
}

interface RealtimeOptions {
  path: string;
  logger: {
    info: (...args: unknown[]) => void;
    warn: (...args: unknown[]) => void;
  };
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function setupRealtimeServer(server: ServerType, state: ApiRuntimeState, options: RealtimeOptions) {
  const clients = new Map<string, ConnectedClient>();
  const wss = new WebSocketServer({ server: server as unknown as Server, path: options.path });

  wss.on("error", (error) => {
    options.logger.warn("WebSocket server error", error);
  });

  wss.on("connection", (ws) => {
    const clientId = crypto.randomUUID();
    options.logger.info("WebSocket connected", clientId);

    sendJson(ws, {
      type: "hello",
      data: {
        service: "dcop-api",
      },
    });

    ws.on("message", (raw) => {
      try {
        const message = JSON.parse(raw.toString()) as SubscribeMessage;
        if (message.type !== "subscribe") {
          return;
        }

        const client: ConnectedClient = {
          ws,
          tenantId: message.tenantId,
          role: message.role,
          subscribedTrucks: new Set(message.truckIds ?? []),
        };

        clients.set(clientId, client);

        sendJson(ws, {
          type: "bootstrap",
          data: {
            trucks: state.listLiveTrucks(message.tenantId),
            plants: state.listPlantStatus(message.tenantId),
            suggestions: state.listPendingSuggestions(message.tenantId),
          },
        });
      } catch (error) {
        options.logger.warn("Ignoring invalid websocket payload", error);
        sendJson(ws, {
          type: "error",
          data: {
            message: "Invalid websocket payload.",
          },
        });
      }
    });

    ws.on("close", () => {
      clients.delete(clientId);
      options.logger.info("WebSocket disconnected", clientId);
    });
  });

  const heartbeat = setInterval(() => {
    for (const [, client] of clients) {
      sendJson(client.ws, {
        type: "heartbeat",
        data: {
          at: new Date().toISOString(),
        },
      });
    }
  }, 30_000);

  // Fan out invalidation nudges to all clients for the affected tenant
  nudgeBus.onInvalidate((event) => {
    for (const [, client] of clients) {
      if (client.tenantId === event.tenantId) {
        sendJson(client.ws, {
          type: "invalidate",
          resources: event.resources,
        });
      }
    }
  });

  wss.on("close", () => {
    clearInterval(heartbeat);
  });

  return { wss };
}
