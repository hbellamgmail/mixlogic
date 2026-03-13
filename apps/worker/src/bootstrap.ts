import {
  AdapterManager,
  createDefaultRegistry,
  type TenantAdapterConfig,
} from "@dcop/adapters";

import type { WorkerEnv } from "./config";
import { handleEvents } from "./event-handler";

export async function bootstrapWorker(
  env: WorkerEnv,
  logger: {
    info: (...args: unknown[]) => void;
  },
) {
  const manager = new AdapterManager(createDefaultRegistry(), async (events) => {
    await handleEvents(events, logger);
  });

  const tenantConfigs: TenantAdapterConfig[] = env.WORKER_ENABLE_STUB_TENANT
    ? [
        {
          tenantId: env.WORKER_STUB_TENANT_ID,
          adapters: [
            {
              vendor: "stub_gps",
              systemType: "gps",
              credentials: {},
              pollIntervalMs: env.WORKER_POLL_INTERVAL_MS,
            },
          ],
        },
      ]
    : [];

  for (const config of tenantConfigs) {
    await manager.startTenant(config);
    logger.info("Started tenant adapter set", config.tenantId);
  }

  return {
    manager,
    stop: async () => {
      await manager.stopAll();
    },
  };
}
