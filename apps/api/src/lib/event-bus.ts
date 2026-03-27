import { EventEmitter } from "node:events";

export type InvalidateResource = "tickets" | "trucks" | "orders" | "auth";

export interface InvalidateEvent {
  tenantId: string;
  resources: InvalidateResource[];
}

class NudgeBus extends EventEmitter {
  publish(event: InvalidateEvent) {
    this.emit("invalidate", event);
  }

  onInvalidate(handler: (event: InvalidateEvent) => void) {
    this.on("invalidate", handler);
  }
}

/** Singleton event bus for broadcasting cache invalidation nudges to connected clients. */
export const nudgeBus = new NudgeBus();
