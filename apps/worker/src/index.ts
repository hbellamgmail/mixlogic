import "dotenv/config";

import { createLogger } from "@dcop/shared";

import { bootstrapWorker } from "./bootstrap";
import { readWorkerEnv } from "./config";

const env = readWorkerEnv();
const logger = createLogger(env.WORKER_NAME);

const { manager, stop } = await bootstrapWorker(env, logger);

logger.info("Worker started.");
logger.info("Loaded adapters", manager.getAllHealth().length);

const heartbeat = setInterval(() => {
  logger.info("Worker heartbeat", {
    adapters: manager.getAllHealth().length,
  });
}, 60_000);

async function shutdown(signal: string) {
  logger.info(`Shutting down after ${signal}`);
  clearInterval(heartbeat);
  await stop();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
