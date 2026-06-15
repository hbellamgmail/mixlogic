import { getTableColumns, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

/**
 * Idempotent insert keyed on the table's `id` primary key.
 *
 * On a fresh database this is a plain insert; on a re-run it updates every other
 * column to the seeded value (`excluded.*`). That makes `pnpm db:seed` a safe,
 * repeatable refresh — it never duplicates rows and never touches data that
 * isn't part of the seed (no global table wipe).
 *
 * Accepts a single row or an array. `db` is the drizzle instance or a
 * transaction handle (typed loosely to avoid drizzle's table-generic noise in
 * this script-only helper).
 */
export async function upsertById(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  table: PgTable,
  rows: Record<string, unknown> | Record<string, unknown>[],
): Promise<void> {
  const list = Array.isArray(rows) ? rows : [rows];
  if (list.length === 0) return;

  const columns = getTableColumns(table) as Record<string, { name: string }>;
  const set: Record<string, unknown> = {};
  for (const key of Object.keys(columns)) {
    if (key === "id") continue;
    set[key] = sql`excluded.${sql.identifier(columns[key].name)}`;
  }

  await db
    .insert(table)
    .values(list)
    .onConflictDoUpdate({ target: columns.id, set });
}
