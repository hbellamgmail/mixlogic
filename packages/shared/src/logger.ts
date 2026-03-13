type LogLevel = "info" | "warn" | "error";

function write(level: LogLevel, scope: string, args: unknown[]) {
  const prefix = `[${scope}]`;
  const method = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  method(prefix, ...args);
}

export function createLogger(scope: string) {
  return {
    info: (...args: unknown[]) => write("info", scope, args),
    warn: (...args: unknown[]) => write("warn", scope, args),
    error: (...args: unknown[]) => write("error", scope, args),
  };
}
