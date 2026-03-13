import type { BaseAdapter } from "./base-adapter";
import type { AdapterConfig } from "./base-adapter";

import { StubGpsAdapter } from "./stub-adapter";

export type AdapterFactory = (config: AdapterConfig) => BaseAdapter;

export interface AdapterRegistry {
  get(config: AdapterConfig): BaseAdapter;
}

export class StaticAdapterRegistry implements AdapterRegistry {
  constructor(private readonly factories: Map<string, AdapterFactory>) {}

  get(config: AdapterConfig) {
    const factory = this.factories.get(config.vendor);

    if (!factory) {
      throw new Error(`No adapter registered for vendor "${config.vendor}".`);
    }

    return factory(config);
  }
}

export function createDefaultRegistry() {
  return new StaticAdapterRegistry(
    new Map<string, AdapterFactory>([
      ["stub_gps", (config) => new StubGpsAdapter(config)],
    ]),
  );
}
