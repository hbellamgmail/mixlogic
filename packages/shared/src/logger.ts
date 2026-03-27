import { AsyncLocalStorage } from "node:async_hooks";

type LogLevel = "info" | "warn" | "error";

const requestContext = new AsyncLocalStorage<{ requestId: string }>();

/** Run a callback with a request ID attached to all log output. */
export function withRequestId<T>(requestId: string, fn: () => T): T {
  return requestContext.run({ requestId }, fn);
}

/** Get the current request ID (if inside a withRequestId scope). */
export function getRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}

function serialize(value: unknown): unknown {
  if (value instanceof Error) {
    return { message: value.message, stack: value.stack, name: value.name };
  }
  return value;
}

function write(level: LogLevel, scope: string, args: unknown[]) {
  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    scope,
  };

  if (typeof args[0] === "string") {
    entry.message = args[0];
    if (args.length > 1) {
      entry.data = args.slice(1).map(serialize);
    }
  } else if (args.length > 0) {
    entry.data = args.map(serialize);
  }

  const requestId = getRequestId();
  if (requestId) {
    entry.requestId = requestId;
  }

  const method = level === "error" ? process.stderr : process.stdout;
  method.write(JSON.stringify(entry) + "\n");
}

export function createLogger(scope: string) {
  return {
    info: (...args: unknown[]) => write("info", scope, args),
    warn: (...args: unknown[]) => write("warn", scope, args),
    error: (...args: unknown[]) => write("error", scope, args),
  };
}
