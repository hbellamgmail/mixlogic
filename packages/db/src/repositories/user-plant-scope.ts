import { and, eq } from "drizzle-orm";

import type { UserPlantScope } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { tenantMemberships, userPlantScope } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapUserPlantScope(row: typeof userPlantScope.$inferSelect): UserPlantScope {
  return {
    id: row.id,
    membershipId: row.membershipId,
    plantId: row.plantId,
    assignedBy: row.assignedBy,
    assignedAt: row.assignedAt,
  };
}

async function getMembershipUserId(
  clients: DatabaseClients,
  membershipId: string,
): Promise<string> {
  const db = requireDatabase(clients);
  const [membership] = await db
    .select({ userId: tenantMemberships.userId })
    .from(tenantMemberships)
    .where(eq(tenantMemberships.id, membershipId))
    .limit(1);

  if (!membership) {
    throw new Error(`Membership ${membershipId} not found.`);
  }

  return membership.userId;
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface UserPlantScopeRepository {
  listByMembership(membershipId: string): Promise<UserPlantScope[]>;
  listByPlant(plantId: string): Promise<UserPlantScope[]>;
  /** Assign a plant to a user's scope. Idempotent (skips if already assigned). */
  assign(id: string, membershipId: string, plantId: string, assignedBy: string | null): Promise<UserPlantScope | null>;
  /** Remove a plant from a user's scope. Hard delete. */
  unassign(membershipId: string, plantId: string): Promise<boolean>;
  /** Replace all plant scope entries for a user. */
  replaceMembershipScope(membershipId: string, entries: { id: string; plantId: string }[], assignedBy: string | null): Promise<UserPlantScope[]>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createUserPlantScopeRepository(clients: DatabaseClients): UserPlantScopeRepository {
  return {
    async listByMembership(membershipId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(userPlantScope)
        .where(eq(userPlantScope.membershipId, membershipId));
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

    async assign(id, membershipId, plantId, assignedBy) {
      const db = requireDatabase(clients);
      const userId = await getMembershipUserId(clients, membershipId);
      const rows = await db
        .insert(userPlantScope)
        .values({ id, userId, membershipId, plantId, assignedBy })
        .onConflictDoNothing({ target: [userPlantScope.membershipId, userPlantScope.plantId] })
        .returning();
      return rows.length > 0 ? mapUserPlantScope(rows[0]) : null;
    },

    async unassign(membershipId, plantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .delete(userPlantScope)
        .where(and(eq(userPlantScope.membershipId, membershipId), eq(userPlantScope.plantId, plantId)))
        .returning();
      return rows.length > 0;
    },

    async replaceMembershipScope(membershipId, entries, assignedBy) {
      const db = requireDatabase(clients);
      const userId = await getMembershipUserId(clients, membershipId);

      await db
        .delete(userPlantScope)
        .where(eq(userPlantScope.membershipId, membershipId));
      if (entries.length === 0) return [];
      const rows = await db
        .insert(userPlantScope)
        .values(entries.map((e) => ({
          id: e.id,
          userId,
          membershipId,
          plantId: e.plantId,
          assignedBy,
        })))
        .returning();
      return rows.map(mapUserPlantScope);
    },
  };
}
