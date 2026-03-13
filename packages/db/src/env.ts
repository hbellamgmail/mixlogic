import { readEnv } from "@dcop/shared";
import { z } from "zod";

export const databaseEnvSchema = {
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
};

export function readDatabaseEnv(source: Record<string, string | undefined> = process.env) {
  return readEnv(databaseEnvSchema, source);
}
