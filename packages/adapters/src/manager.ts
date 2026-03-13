import type { SystemEvent } from "@dcop/types";

import type { AdapterRegistry } from "./registry";
import type { AdapterHealth, AdapterSystemType } from "./base-adapter";

export interface TenantAdapterConfig {
  tenantId: string;
  adapters: Array<{
    vendor: string;
    systemType: AdapterSystemType;
    credentials: Record<string, string>;
    pollIntervalMs?: number;
  }>;
}

export class AdapterManager {
  private readonly adapters = new Map<string, Awaited<ReturnType<AdapterRegistry["get"]>>>();

  constructor(
    private readonly registry: AdapterRegistry,
    private readonly eventHandler: (events: SystemEvent[]) => Promise<void>,
  ) {}

  async startTenant(config: TenantAdapterConfig) {
    for (const adapterConfig of config.adapters) {
      const key = `${config.tenantId}:${adapterConfig.vendor}`;
      if (this.adapters.has(key)) {
        continue;
      }

      const adapter = this.registry.get({
        adapterId: key,
        tenantId: config.tenantId,
        vendor: adapterConfig.vendor,
        systemType: adapterConfig.systemType,
        credentials: adapterConfig.credentials,
        pollIntervalMs: adapterConfig.pollIntervalMs ?? 30_000,
      });

      await adapter.start(this.eventHandler);
      this.adapters.set(key, adapter);
    }
  }

  async stopTenant(tenantId: string) {
    const matches = Array.from(this.adapters.entries()).filter(([key]) => key.startsWith(`${tenantId}:`));
    for (const [key, adapter] of matches) {
      await adapter.stop();
      this.adapters.delete(key);
    }
  }

  async stopAll() {
    for (const [, adapter] of this.adapters) {
      await adapter.stop();
    }
    this.adapters.clear();
  }

  getAllHealth(): AdapterHealth[] {
    return Array.from(this.adapters.values()).map((adapter) => adapter.getHealth());
  }
}
