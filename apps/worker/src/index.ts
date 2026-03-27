import "dotenv/config";

import { createServer } from "node:http";
import { createLogger } from "@dcop/shared";

import { bootstrapWorker } from "./bootstrap";
import { readWorkerEnv } from "./config";

const HEALTH_PORT = 8080;
const SHUTDOWN_TIMEOUT_MS = 30_000;

const env = readWorkerEnv();
const logger = createLogger(env.WORKER_NAME);

const { manager, stop } = await bootstrapWorker(env, logger);

logger.info("Worker started.");
logger.info("Loaded adapters", manager.getAllHealth().length);

let lastHeartbeat = Date.now();

const heartbeat = setInterval(() => {
  lastHeartbeat = Date.now();
  logger.info("Worker heartbeat", {
    adapters: manager.getAllHealth().length,
  });
}, 60_000);

// Health endpoint for ECS health checks
const healthServer = createServer((req, res) => {
  if (req.url === "/health" && req.method === "GET") {
    const adapterCount = manager.getAllHealth().length;
    const heartbeatAge = Date.now() - lastHeartbeat;
    const healthy = heartbeatAge < 120_000; // 2 minutes tolerance

    res.writeHead(healthy ? 200 : 503, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: healthy ? "ok" : "unhealthy",
        service: "worker",
        adapters: adapterCount,
        lastHeartbeatMs: heartbeatAge,
        timestamp: new Date().toISOString(),
      }),
    );
  } else {
    res.writeHead(404);
    res.end();
  }
});

healthServer.listen(HEALTH_PORT, () => {
  logger.info(`Worker health endpoint on port ${HEALTH_PORT}`);
});

async function shutdown(signal: string) {
  logger.info(`Shutting down after ${signal}`);
  clearInterval(heartbeat);
  healthServer.close();
  await stop();
  process.exit(0);
}

// Force exit if drain takes too long
function shutdownWithTimeout(signal: string) {
  void shutdown(signal);
  setTimeout(() => {
    logger.error("Shutdown timeout exceeded, force exiting");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}

process.on("SIGINT", () => shutdownWithTimeout("SIGINT"));
process.on("SIGTERM", () => shutdownWithTimeout("SIGTERM"));
