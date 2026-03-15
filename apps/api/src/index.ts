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

import { closeDatabaseClients, createDatabaseClients } from "@dcop/db";
import { createLogger } from "@dcop/shared";

import { readApiEnv } from "./config";
import { createContext } from "./context";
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

app.get("/", (c) =>
  c.json({
    name: "dcop-api",
    status: "ok",
  }),
);

app.get("/health", (c) =>
  c.json({
    status: "ok",
    service: "api",
    timestamp: new Date().toISOString(),
  }),
);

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

function shutdown(signal: string) {
  logger.info(`Shutting down after ${signal}`);
  realtime.wss.close();
  server.close();
  void closeDatabaseClients(clients);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
