import { copyFileSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import process from "node:process";

const DEFAULT_DATABASE_URL = "postgresql://dcop:dcop@127.0.0.1:5432/dcop";
const pnpmCommand = process.platform === "win32" ? "pnpm.cmd" : "pnpm";

function ensureEnvFile() {
  if (!existsSync(".env") && existsSync(".env.example")) {
    copyFileSync(".env.example", ".env");
    console.log("[dev:local] Created .env from .env.example");
  }
}

function createChildEnv() {
  return {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  };
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      env: createChildEnv(),
      ...options,
    });

    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }

      if (signal) {
        reject(new Error(`${command} ${args.join(" ")} exited with signal ${signal}`));
        return;
      }

      reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

function startService(name, args) {
  const child = spawn(pnpmCommand, args, {
    stdio: "inherit",
    env: createChildEnv(),
  });

  child.on("error", (error) => {
    console.error(`[dev:local] ${name} failed to start`, error);
  });

  return child;
}

function assertPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once("error", (error) => {
      if (error && typeof error === "object" && "code" in error && error.code === "EADDRINUSE") {
        reject(new Error(`Port ${port} is already in use. Stop the existing process and rerun pnpm dev:local.`));
        return;
      }

      reject(error);
    });

    server.once("listening", () => {
      server.close(() => resolve());
    });

    server.listen(port, "127.0.0.1");
  });
}

async function main() {
  ensureEnvFile();

  console.log("[dev:local] Starting local Postgres");
  await run(pnpmCommand, ["db:up"]);

  console.log("[dev:local] Running migrations");
  await run(pnpmCommand, ["db:migrate"]);

  console.log("[dev:local] Seeding demo tenant");
  await run(pnpmCommand, ["db:seed"]);

  await assertPortAvailable(3000);
  await assertPortAvailable(5173);

  console.log("[dev:local] Starting API and web");
  console.log("[dev:local] API: http://127.0.0.1:3000");
  console.log("[dev:local] Web: http://127.0.0.1:5173/dispatcher");

  const children = [
    startService("api", ["--filter", "@dcop/api", "start"]),
    startService("web", ["--filter", "@dcop/web", "dev", "--host", "127.0.0.1", "--port", "5173", "--strictPort"]),
  ];

  let shuttingDown = false;

  const shutdown = (signal) => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    console.log(`[dev:local] Shutting down after ${signal}`);

    for (const child of children) {
      if (!child.killed) {
        child.kill("SIGINT");
      }
    }
  };

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => shutdown(signal));
  }

  const exitPromises = children.map(
    (child) =>
      new Promise((resolve) => {
        child.on("exit", (code, signal) => resolve({ code, signal }));
      }),
  );

  const firstExit = await Promise.race(exitPromises);
  if (!shuttingDown) {
    const code = typeof firstExit.code === "number" ? firstExit.code : 1;
    console.error("[dev:local] A service exited unexpectedly. Stopping the remaining processes.");
    shutdown("service exit");
    process.exitCode = code === 0 ? 1 : code;
  }

  await Promise.all(exitPromises);
}

await main().catch((error) => {
  console.error("[dev:local] Failed", error);
  process.exitCode = 1;
});
