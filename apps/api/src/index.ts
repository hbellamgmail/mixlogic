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
import { serveStatic } from "@hono/node-server/serve-static";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { Hono } from "hono";

import { checkDatabaseConnection, closeDatabaseClients, createDatabaseClients } from "@dcop/db";
import { createLogger } from "@dcop/shared";

import { getCookie, setCookie, deleteCookie } from "hono/cookie";

import { readApiEnv } from "./config";
import { createContext } from "./context";
import { getAuthorizationUrl, exchangeCodeForSession, loadSession, provisionWorkOSUser, refreshSession, getSessionCookieOptions } from "./lib/workos";
import { requestLogger } from "./middleware/request-logger";
import { appRouter } from "./routers";
import { setupRealtimeServer } from "./realtime";
import { createCopilotStreamRoutes } from "./routes/copilot-stream";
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
app.use("/api/copilot/*", requestLogger);

// Copilot streaming SSE routes (before tRPC and static files)
const copilotStreamApp = createCopilotStreamRoutes({ env, clients, state });
app.route("/", copilotStreamApp);

app.get("/api/status", (c) =>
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

/* ------------------------------------------------------------------ */
/*  Auth routes (WorkOS AuthKit)                                       */
/* ------------------------------------------------------------------ */

app.get("/auth/login", (c) => {
  // Local dev without WorkOS configured: the app authenticates via the
  // x-dev-user-email header (see createContext), so skip AuthKit and drop the
  // user straight into the app as the seeded dev user. Setting WORKOS_CLIENT_ID
  // locally still exercises the real AuthKit flow for testing.
  if (env.NODE_ENV !== "production" && !env.WORKOS_CLIENT_ID) {
    return c.redirect("/");
  }
  if (!env.WORKOS_CLIENT_ID) {
    return c.json({ error: "WorkOS not configured" }, 500);
  }
  const url = getAuthorizationUrl(env);
  return c.redirect(url);
});

app.get("/auth/callback", async (c) => {
  const code = c.req.query("code");
  if (!code) {
    return c.json({ error: "Missing authorization code" }, 400);
  }
  try {
    logger.info("Auth callback: exchanging code");
    const { user: workosUser, sealedSession } = await exchangeCodeForSession(env, code);
    logger.info("Auth callback: code exchanged", { workosUserId: workosUser.id, email: workosUser.email, sealedSessionLength: sealedSession?.length ?? 0 });

    const result = await provisionWorkOSUser(env, clients, workosUser, undefined, state.defaultTenantId);

    if (result.status === "rejected") {
      logger.warn("Auth callback: rejected authenticated user", {
        email: workosUser.email,
        reason: result.reason,
      });
      return c.redirect(`/?error=${result.reason}`);
    }

    logger.info("Auth callback: user provisioned, setting cookie", { userId: result.user.id });
    setCookie(c, "wos-session", sealedSession, getSessionCookieOptions(env));
    return c.redirect("/");
  } catch (err) {
    logger.error("Auth callback failed", err);
    return c.json({ error: "Authentication failed" }, 500);
  }
});

app.get("/auth/logout", async (c) => {
  const cookieValue = getCookie(c, "wos-session");
  deleteCookie(c, "wos-session", { path: "/" });

  if (cookieValue && env.WORKOS_COOKIE_PASSWORD) {
    try {
      const session = loadSession(env, cookieValue);
      const logoutUrl = await session.getLogoutUrl();
      return c.redirect(logoutUrl);
    } catch {
      // Session expired or invalid — just clear cookie and redirect
    }
  }

  const redirectTo = env.WORKOS_LOGOUT_REDIRECT_URI ?? "/";
  return c.redirect(redirectTo);
});

/* ------------------------------------------------------------------ */
/*  tRPC                                                               */
/* ------------------------------------------------------------------ */

app.all("/trpc/*", async (c) => {
  let sessionCookie: string | undefined;
  let refreshedCookieValue: string | undefined;

  // Attempt session refresh before tRPC handles the request.
  // We do this here (not in createContext) because only the Hono
  // layer can set cookies on the HTTP response.
  const rawCookie = getCookie(c, "wos-session");
  if (rawCookie && env.WORKOS_CLIENT_ID) {
    const result = await refreshSession(env, rawCookie);
    switch (result.status) {
      case "valid":
        sessionCookie = rawCookie;
        break;
      case "refreshed":
        sessionCookie = result.sealedSession;
        refreshedCookieValue = result.sealedSession;
        break;
      case "expired":
        // Session fully dead — clear cookie, request proceeds as unauthenticated
        sessionCookie = undefined;
        refreshedCookieValue = ""; // signals deletion
        break;
    }
  }

  const response = await fetchRequestHandler({
    endpoint: "/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext: async () =>
      createContext({
        env,
        clients,
        request: c.req.raw,
        state,
        sessionCookie,
      }),
  });

  // Attach the refreshed cookie to the tRPC response.
  // fetchRequestHandler returns its own Response (not Hono's c.res),
  // so we must append the Set-Cookie header directly.
  if (refreshedCookieValue !== undefined) {
    const opts = getSessionCookieOptions(env);
    if (refreshedCookieValue === "") {
      // Delete the cookie
      response.headers.append(
        "Set-Cookie",
        `wos-session=; Path=${opts.path}; Max-Age=0; HttpOnly; SameSite=${opts.sameSite}${opts.secure ? "; Secure" : ""}`,
      );
    } else {
      response.headers.append(
        "Set-Cookie",
        `wos-session=${refreshedCookieValue}; Path=${opts.path}; Max-Age=${opts.maxAge}; HttpOnly; SameSite=${opts.sameSite}${opts.secure ? "; Secure" : ""}`,
      );
    }
  }

  return response;
});

/* ------------------------------------------------------------------ */
/*  Static files — serve the web app from the same domain              */
/* ------------------------------------------------------------------ */

const webDistRoot = resolve(process.cwd(), "../../apps/web/dist");

// Serve static assets (JS, CSS, images, etc.)
app.use("/*", serveStatic({ root: webDistRoot, rewriteRequestPath: (p) => p }));

// SPA fallback — any non-API route that didn't match a static file gets index.html
app.get("*", async (c) => {
  const indexPath = resolve(webDistRoot, "index.html");
  if (existsSync(indexPath)) {
    const { readFile } = await import("node:fs/promises");
    const html = await readFile(indexPath, "utf-8");
    return c.html(html);
  }
  return c.json({ name: "dcop-api", status: "ok" });
});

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
