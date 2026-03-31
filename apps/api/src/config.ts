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
  AI_GATEWAY_API_KEY: z.string().optional(),
  AI_GATEWAY_MODEL: z.string().optional(),
  WORKOS_CLIENT_ID: z.string().optional(),
  WORKOS_API_KEY: z.string().optional(),
  WORKOS_REDIRECT_URI: z.string().optional(),
  WORKOS_LOGOUT_REDIRECT_URI: z.string().optional(),
  WORKOS_COOKIE_PASSWORD: z.string().min(32).optional(),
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
  AI_GATEWAY_API_KEY?: string;
  AI_GATEWAY_MODEL?: string;
  WORKOS_CLIENT_ID?: string;
  WORKOS_API_KEY?: string;
  WORKOS_REDIRECT_URI?: string;
  WORKOS_LOGOUT_REDIRECT_URI?: string;
  WORKOS_COOKIE_PASSWORD?: string;
}

export function readApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  const env = readEnv(apiEnvSchema, source);

  if (env.NODE_ENV === "production") {
    const missing = (["DATABASE_URL", "WORKOS_CLIENT_ID", "WORKOS_API_KEY", "WORKOS_REDIRECT_URI", "WORKOS_COOKIE_PASSWORD"] as const).filter((k) => !env[k]);
    if (missing.length > 0) {
      throw new Error(`[api] Missing required env vars in production: ${missing.join(", ")}`);
    }
  }

  return {
    ...env,
    API_PORT: readOptionalNumber(env.API_PORT, defaultPorts.api),
  };
}
