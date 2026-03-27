import { and, eq } from "drizzle-orm";

import type { UserPlantScope } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { userPlantScope } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapUserPlantScope(row: typeof userPlantScope.$inferSelect): UserPlantScope {
  return {
    id: row.id,
    userId: row.userId,
    plantId: row.plantId,
    assignedBy: row.assignedBy,
    assignedAt: row.assignedAt,
  };
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface UserPlantScopeRepository {
  listByUser(userId: string): Promise<UserPlantScope[]>;
  listByPlant(plantId: string): Promise<UserPlantScope[]>;
  /** Assign a plant to a user's scope. Idempotent (skips if already assigned). */
  assign(id: string, userId: string, plantId: string, assignedBy: string | null): Promise<UserPlantScope | null>;
  /** Remove a plant from a user's scope. Hard delete. */
  unassign(userId: string, plantId: string): Promise<boolean>;
  /** Replace all plant scope entries for a user. */
  replaceUserScope(userId: string, entries: { id: string; plantId: string }[], assignedBy: string | null): Promise<UserPlantScope[]>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createUserPlantScopeRepository(clients: DatabaseClients): UserPlantScopeRepository {
  return {
    async listByUser(userId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(userPlantScope)
        .where(eq(userPlantScope.userId, userId));
      return rows.map(mapUserPlantScope);
    },

    async listByPlant(plantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(userPlantScope)
        .where(eq(userPlantScope.plantId, plantId));
      return rows.map(mapUserPlantScope);
    },

    async assign(id, userId, plantId, assignedBy) {
      const db = requireDatabase(clients);
      const rows = await db
        .insert(userPlantScope)
        .values({ id, userId, plantId, assignedBy })
        .onConflictDoNothing({ target: [userPlantScope.userId, userPlantScope.plantId] })
        .returning();
      return rows.length > 0 ? mapUserPlantScope(rows[0]) : null;
    },

    async unassign(userId, plantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .delete(userPlantScope)
        .where(and(eq(userPlantScope.userId, userId), eq(userPlantScope.plantId, plantId)))
        .returning();
      return rows.length > 0;
    },

    async replaceUserScope(userId, entries, assignedBy) {
      const db = requireDatabase(clients);
      await db
        .delete(userPlantScope)
        .where(eq(userPlantScope.userId, userId));
      if (entries.length === 0) return [];
      const rows = await db
        .insert(userPlantScope)
        .values(entries.map((e) => ({ id: e.id, userId, plantId: e.plantId, assignedBy })))
        .returning();
      return rows.map(mapUserPlantScope);
    },
  };
}
