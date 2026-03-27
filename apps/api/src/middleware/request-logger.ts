import type { MiddlewareHandler } from "hono";
import { createLogger, withRequestId } from "@dcop/shared";

const logger = createLogger("http");

export const requestLogger: MiddlewareHandler = async (c, next) => {
  const requestId = c.req.header("x-request-id") ?? crypto.randomUUID();
  const start = performance.now();

  c.header("x-request-id", requestId);

  await withRequestId(requestId, async () => {
    logger.info("request", {
      method: c.req.method,
      path: c.req.path,
      tenant: c.req.header("x-tenant-id"),
    });

    await next();

    const duration = Math.round(performance.now() - start);
    logger.info("response", {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: duration,
    });
  });
};
