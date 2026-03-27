import { readEnv, readOptionalNumber } from "@dcop/shared";
import { z } from "zod";

const workerEnvSchema = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  WORKER_NAME: z.string().default("dcop-worker"),
  WORKER_ENABLE_STUB_TENANT: z.enum(["true", "false"]).default("false"),
  WORKER_STUB_TENANT_ID: z.string().default("demo-tenant"),
  WORKER_POLL_INTERVAL_MS: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  EVENT_QUEUE_URL: z.string().optional(),
  DEAD_LETTER_QUEUE_URL: z.string().optional(),
  EVENT_ARCHIVE_BUCKET: z.string().optional(),
};

export interface WorkerEnv {
  NODE_ENV: "development" | "test" | "production";
  WORKER_NAME: string;
  WORKER_ENABLE_STUB_TENANT: boolean;
  WORKER_STUB_TENANT_ID: string;
  WORKER_POLL_INTERVAL_MS: number;
  DATABASE_URL?: string;
  REDIS_URL?: string;
  EVENT_QUEUE_URL?: string;
  DEAD_LETTER_QUEUE_URL?: string;
  EVENT_ARCHIVE_BUCKET?: string;
}

export function readWorkerEnv(source: Record<string, string | undefined> = process.env): WorkerEnv {
  const env = readEnv(workerEnvSchema, source);

  if (env.NODE_ENV === "production") {
    const missing = (["DATABASE_URL", "REDIS_URL", "EVENT_QUEUE_URL"] as const).filter((k) => !env[k]);
    if (missing.length > 0) {
      throw new Error(`[worker] Missing required env vars in production: ${missing.join(", ")}`);
    }
  }

  return {
    ...env,
    WORKER_ENABLE_STUB_TENANT: env.WORKER_ENABLE_STUB_TENANT === "true",
    WORKER_POLL_INTERVAL_MS: readOptionalNumber(env.WORKER_POLL_INTERVAL_MS, 30_000),
  };
}
