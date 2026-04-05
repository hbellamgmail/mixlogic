import { and, eq } from "drizzle-orm";

import type { UserRole } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { tenantMemberships, userRoles } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapUserRole(row: typeof userRoles.$inferSelect): UserRole {
  return {
    id: row.id,
    membershipId: row.membershipId,
    roleId: row.roleId,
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

export interface UserRoleRepository {
  listByMembership(membershipId: string): Promise<UserRole[]>;
  listByRole(roleId: string): Promise<UserRole[]>;
  /** Assign a role to a user. Idempotent (skips if already assigned). */
  assign(id: string, membershipId: string, roleId: string, assignedBy: string | null): Promise<UserRole | null>;
  /** Remove a role from a user. Hard delete (join table). */
  unassign(membershipId: string, roleId: string): Promise<boolean>;
  /** Replace all roles for a user. Deletes existing, inserts new set. */
  replaceMembershipRoles(membershipId: string, entries: { id: string; roleId: string }[], assignedBy: string | null): Promise<UserRole[]>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createUserRoleRepository(clients: DatabaseClients): UserRoleRepository {
  return {
    async listByMembership(membershipId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(userRoles)
        .where(eq(userRoles.membershipId, membershipId));
      return rows.map(mapUserRole);
    },

    async listByRole(roleId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(userRoles)
        .where(eq(userRoles.roleId, roleId));
      return rows.map(mapUserRole);
    },

    async assign(id, membershipId, roleId, assignedBy) {
      const db = requireDatabase(clients);
      const userId = await getMembershipUserId(clients, membershipId);
      const rows = await db
        .insert(userRoles)
        .values({ id, userId, membershipId, roleId, assignedBy })
        .onConflictDoNothing({ target: [userRoles.membershipId, userRoles.roleId] })
        .returning();
      return rows.length > 0 ? mapUserRole(rows[0]) : null;
    },

    async unassign(membershipId, roleId) {
      const db = requireDatabase(clients);
      const rows = await db
        .delete(userRoles)
        .where(and(eq(userRoles.membershipId, membershipId), eq(userRoles.roleId, roleId)))
        .returning();
      return rows.length > 0;
    },

    async replaceMembershipRoles(membershipId, entries, assignedBy) {
      const db = requireDatabase(clients);
      const userId = await getMembershipUserId(clients, membershipId);

      // Delete all existing roles for this membership
      await db
        .delete(userRoles)
        .where(eq(userRoles.membershipId, membershipId));
      if (entries.length === 0) return [];

      // Insert new set
      const rows = await db
        .insert(userRoles)
        .values(entries.map((e) => ({
          id: e.id,
          userId,
          membershipId,
          roleId: e.roleId,
          assignedBy,
        })))
        .returning();
      return rows.map(mapUserRole);
    },
  };
}
