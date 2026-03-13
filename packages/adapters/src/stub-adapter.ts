import type { SystemEvent } from "@dcop/types";

import { BaseAdapter, type AdapterConfig } from "./base-adapter";

export class StubGpsAdapter extends BaseAdapter {
  constructor(config: AdapterConfig) {
    super({
      ...config,
      vendor: config.vendor || "stub_gps",
      systemType: "gps",
      pollIntervalMs: config.pollIntervalMs || 30_000,
    });
  }

  protected async testConnection() {
    return;
  }

  protected async fetchRawData() {
    return [];
  }

  protected transformToEvents(_rawData: unknown[]): SystemEvent[] {
    return [];
  }
}
