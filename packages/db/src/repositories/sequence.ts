import { sql } from "drizzle-orm";

import { requireDatabase, type DatabaseClients } from "../client";
import { sequences } from "../schema";

export interface SequenceRepository {
  /**
   * Atomically increment and return the next value for a tenant-scoped sequence.
   * Auto-creates the sequence row if it doesn't exist, starting from `startValue`.
   */
  nextVal(tenantId: string, sequenceName: string, startValue?: number): Promise<number>;
}

export function createSequenceRepository(clients: DatabaseClients): SequenceRepository {
  return {
    async nextVal(tenantId, sequenceName, startValue = 1000) {
      const db = requireDatabase(clients);
      // Atomic upsert: INSERT ... ON CONFLICT DO UPDATE SET current_value = current_value + 1
      const [row] = await db
        .insert(sequences)
        .values({
          tenantId,
          sequenceName,
          currentValue: startValue + 1,
        })
        .onConflictDoUpdate({
          target: [sequences.tenantId, sequences.sequenceName],
          set: { currentValue: sql`${sequences.currentValue} + 1` },
        })
        .returning({ value: sequences.currentValue });
      return row.value;
    },
  };
}
