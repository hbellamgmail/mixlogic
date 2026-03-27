import { defaultPorts, readEnv, readOptionalNumber } from "@dcop/shared";
import { z } from "zod";

const apiEnvSchema = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("127.0.0.1"),
  API_PORT: z.string().optional(),
  WS_PATH: z.string().default("/ws"),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  EVENT_QUEUE_URL: z.string().optional(),
  EVENT_ARCHIVE_BUCKET: z.string().optional(),
};

export interface ApiEnv {
  NODE_ENV: "development" | "test" | "production";
  API_HOST: string;
  API_PORT: number;
  WS_PATH: string;
  DATABASE_URL?: string;
  REDIS_URL?: string;
  EVENT_QUEUE_URL?: string;
  EVENT_ARCHIVE_BUCKET?: string;
}

export function readApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  const env = readEnv(apiEnvSchema, source);

  if (env.NODE_ENV === "production") {
    const missing = (["DATABASE_URL", "REDIS_URL"] as const).filter((k) => !env[k]);
    if (missing.length > 0) {
      throw new Error(`[api] Missing required env vars in production: ${missing.join(", ")}`);
    }
  }

  return {
    ...env,
    API_PORT: readOptionalNumber(env.API_PORT, defaultPorts.api),
  };
}
