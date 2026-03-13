import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { readDatabaseEnv } from "./env";
import * as schema from "./schema";

export type DcopDatabase = NodePgDatabase<typeof schema>;

export interface DatabaseClients {
  database: {
    configured: boolean;
    connectionString: string | null;
    pool: Pool | null;
    db: DcopDatabase | null;
  };
  redis: {
    configured: boolean;
    url: string | null;
  };
}

export function createDatabaseClients(source: Record<string, string | undefined> = process.env): DatabaseClients {
  const env = readDatabaseEnv(source);
  const pool = env.DATABASE_URL ? new Pool({ connectionString: env.DATABASE_URL }) : null;

  return {
    database: {
      configured: Boolean(env.DATABASE_URL),
      connectionString: env.DATABASE_URL ?? null,
      pool,
      db: pool ? drizzle(pool, { schema }) : null,
    },
    redis: {
      configured: Boolean(env.REDIS_URL),
      url: env.REDIS_URL ?? null,
    },
  };
}

export function requireDatabase(clients: DatabaseClients): DcopDatabase {
  if (!clients.database.db) {
    throw new Error("Database is not configured. Set DATABASE_URL before using DB-backed routes.");
  }

  return clients.database.db;
}

export async function checkDatabaseConnection(clients: DatabaseClients) {
  if (!clients.database.pool) {
    return {
      configured: false,
      reachable: false,
      error: "DATABASE_URL is not configured.",
    };
  }

  try {
    await clients.database.db?.execute(sql`select 1`);

    return {
      configured: true,
      reachable: true,
      error: null,
    };
  } catch (error) {
    return {
      configured: true,
      reachable: false,
      error: String(error),
    };
  }
}

export async function closeDatabaseClients(clients: DatabaseClients) {
  if (clients.database.pool) {
    await clients.database.pool.end();
  }
}
