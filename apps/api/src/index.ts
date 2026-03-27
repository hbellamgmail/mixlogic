import { config as dotenvConfig } from "dotenv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Walk up from CWD to find the root .env (handles pnpm --filter starting in apps/api)
function findEnvFile(): string | undefined {
  let dir = process.cwd();
  for (;;) {
    const candidate = resolve(dir, ".env");
    if (existsSync(candidate)) return candidate;
    const parent = resolve(dir, "..");
    if (parent === dir) return undefined;
    dir = parent;
  }
}

dotenvConfig({ path: findEnvFile() });

import { serve } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { Hono } from "hono";

import { checkDatabaseConnection, closeDatabaseClients, createDatabaseClients } from "@dcop/db";
import { createLogger } from "@dcop/shared";

import { readApiEnv } from "./config";
import { createContext } from "./context";
import { requestLogger } from "./middleware/request-logger";
import { appRouter } from "./routers";
import { setupRealtimeServer } from "./realtime";
import { createApiRuntimeState } from "./state";

const env = readApiEnv();
const logger = createLogger("api");
const clients = createDatabaseClients({
  DATABASE_URL: env.DATABASE_URL,
  REDIS_URL: env.REDIS_URL,
});
const state = createApiRuntimeState();

const app = new Hono();

// Request logging for all routes (except health — too noisy)
app.use("/trpc/*", requestLogger);

app.get("/", (c) =>
  c.json({
    name: "dcop-api",
    status: "ok",
  }),
);

app.get("/health", async (c) => {
  const checks: Record<string, string> = {};

  // Database check
  if (clients.database.configured) {
    try {
      await checkDatabaseConnection(clients);
      checks.db = "ok";
    } catch {
      checks.db = "error";
    }
  } else {
    checks.db = "unconfigured";
  }

  // Redis check (URL configured but no client instance yet — just report config status)
  checks.redis = clients.redis.configured ? "configured" : "unconfigured";

  const healthy = Object.values(checks).every((v) => v !== "error");

  return c.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "api",
      checks,
      timestamp: new Date().toISOString(),
    },
    healthy ? 200 : 503,
  );
});

app.all("/trpc/*", (c) =>
  fetchRequestHandler({
    endpoint: "/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext: async () =>
      createContext({
        env,
        clients,
        request: c.req.raw,
        state,
      }),
  }),
);

const server = serve({
  fetch: app.fetch,
  hostname: env.API_HOST,
  port: env.API_PORT,
});

const realtime = setupRealtimeServer(server, state, {
  path: env.WS_PATH,
  logger,
});

server.on("listening", () => {
  logger.info(`API server listening on http://${env.API_HOST}:${env.API_PORT}`);
  logger.info(`WebSocket endpoint listening on ws://${env.API_HOST}:${env.API_PORT}${env.WS_PATH}`);
});

server.on("error", (error) => {
  logger.error("HTTP server error", error);
  process.exitCode = 1;
});

const SHUTDOWN_TIMEOUT_MS = 30_000;

function shutdown(signal: string) {
  logger.info(`Shutting down after ${signal}`);

  // Stop accepting new WebSocket connections
  realtime.wss.close();

  // Stop accepting new HTTP connections; wait for in-flight to drain
  server.close(async () => {
    logger.info("HTTP server drained");
    await closeDatabaseClients(clients);
    process.exit(0);
  });

  // Force exit if drain takes too long
  setTimeout(() => {
    logger.error("Shutdown timeout exceeded, force exiting");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
