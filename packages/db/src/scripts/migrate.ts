import "dotenv/config";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Pool } from "pg";

import { readDatabaseEnv } from "../env";

async function waitForDatabase(pool: Pool, attempts = 20, delayMs = 1500) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await pool.query("select 1");
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

async function ensureMigrationsTable(pool: Pool) {
  await pool.query(`
    create table if not exists schema_migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    );
  `);
}

async function readMigrationFiles() {
  const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
  const migrationsDir = path.resolve(scriptsDir, "../../migrations");
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  return Promise.all(
    files.map(async (filename) => ({
      filename,
      sql: await readFile(path.join(migrationsDir, filename), "utf8"),
    })),
  );
}

async function migrate() {
  const env = readDatabaseEnv();

  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for migrations.");
  }

  const pool = new Pool({ connectionString: env.DATABASE_URL });

  try {
    await waitForDatabase(pool);
    await ensureMigrationsTable(pool);

    const appliedRows = await pool.query<{ filename: string }>("select filename from schema_migrations");
    const applied = new Set(appliedRows.rows.map((row) => row.filename));
    const migrations = await readMigrationFiles();

    for (const migration of migrations) {
      if (applied.has(migration.filename)) {
        continue;
      }

      const client = await pool.connect();

      try {
        await client.query("begin");
        await client.query(migration.sql);
        await client.query("insert into schema_migrations (filename) values ($1)", [migration.filename]);
        await client.query("commit");
        console.log(`Applied migration ${migration.filename}`);
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    }

    console.log("Database migrations complete.");
  } finally {
    await pool.end();
  }
}

await migrate();
