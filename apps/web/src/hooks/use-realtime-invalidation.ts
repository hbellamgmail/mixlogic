import { useEffect, useRef, useState } from "react";

import { trpc } from "@/lib/trpc";

type Resource = "tickets" | "trucks" | "orders";

/**
 * Connects to the API WebSocket and listens for "invalidate" nudges.
 * When a nudge arrives, the corresponding React Query caches are invalidated
 * so the dispatch screen refetches only what changed.
 *
 * Returns `isConnected` so callers can fall back to polling when the
 * WebSocket is unavailable.
 */
export function useRealtimeInvalidation(): { isConnected: boolean } {
  const utils = trpc.useUtils();
  const [isConnected, setIsConnected] = useState(false);

  // Keep utils ref stable so the effect doesn't re-run on every render
  const utilsRef = useRef(utils);
  utilsRef.current = utils;

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    let ws: WebSocket;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let attempt = 0;
    let disposed = false;

    // Debounce: accumulate resources over a short window before invalidating
    let pendingResources = new Set<Resource>();
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    function flushInvalidations() {
      const u = utilsRef.current;
      for (const resource of pendingResources) {
        switch (resource) {
          case "tickets":
            void u.ticket.listToday.invalidate();
            void u.ticket.listByStatus.invalidate();
            break;
          case "trucks":
            void u.truck.listLive.invalidate();
            break;
          case "orders":
            void u.order.listByDate.invalidate();
            break;
        }
      }
      pendingResources = new Set();
      debounceTimer = null;
    }

    function scheduleInvalidation(resources: Resource[]) {
      for (const r of resources) pendingResources.add(r);
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(flushInvalidations, 150);
    }

    function connect() {
      if (disposed) return;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        attempt = 0;
        setIsConnected(true);
        ws.send(
          JSON.stringify({
            type: "subscribe",
            tenantId: "demo-tenant",
            role: "dispatcher",
          }),
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            resources?: Resource[];
          };
          if (msg.type === "invalidate" && Array.isArray(msg.resources)) {
            scheduleInvalidation(msg.resources);
          }
        } catch {
          // Ignore malformed messages (e.g. heartbeats parsed ok, bootstrap ignored)
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setIsConnected(false);
        const delay = Math.min(1000 * 2 ** attempt, 30_000);
        attempt++;
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        // onclose will fire after onerror — reconnect handled there
      };
    }

    connect();

    return () => {
      disposed = true;
      clearTimeout(reconnectTimer);
      if (debounceTimer) clearTimeout(debounceTimer);
      ws?.close();
    };
  }, []);

  return { isConnected };
}
