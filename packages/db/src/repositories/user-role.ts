import { and, eq } from "drizzle-orm";

import type { UserRole } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { userRoles } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapUserRole(row: typeof userRoles.$inferSelect): UserRole {
  return {
    id: row.id,
    userId: row.userId,
    roleId: row.roleId,
    assignedBy: row.assignedBy,
    assignedAt: row.assignedAt,
  };
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface UserRoleRepository {
  listByUser(userId: string): Promise<UserRole[]>;
  listByRole(roleId: string): Promise<UserRole[]>;
  /** Assign a role to a user. Idempotent (skips if already assigned). */
  assign(id: string, userId: string, roleId: string, assignedBy: string | null): Promise<UserRole | null>;
  /** Remove a role from a user. Hard delete (join table). */
  unassign(userId: string, roleId: string): Promise<boolean>;
  /** Replace all roles for a user. Deletes existing, inserts new set. */
  replaceUserRoles(userId: string, entries: { id: string; roleId: string }[], assignedBy: string | null): Promise<UserRole[]>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createUserRoleRepository(clients: DatabaseClients): UserRoleRepository {
  return {
    async listByUser(userId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(userRoles)
        .where(eq(userRoles.userId, userId));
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

    async assign(id, userId, roleId, assignedBy) {
      const db = requireDatabase(clients);
      const rows = await db
        .insert(userRoles)
        .values({ id, userId, roleId, assignedBy })
        .onConflictDoNothing({ target: [userRoles.userId, userRoles.roleId] })
        .returning();
      return rows.length > 0 ? mapUserRole(rows[0]) : null;
    },

    async unassign(userId, roleId) {
      const db = requireDatabase(clients);
      const rows = await db
        .delete(userRoles)
        .where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, roleId)))
        .returning();
      return rows.length > 0;
    },

    async replaceUserRoles(userId, entries, assignedBy) {
      const db = requireDatabase(clients);
      // Delete all existing roles for this user
      await db
        .delete(userRoles)
        .where(eq(userRoles.userId, userId));
      if (entries.length === 0) return [];
      // Insert new set
      const rows = await db
        .insert(userRoles)
        .values(entries.map((e) => ({ id: e.id, userId, roleId: e.roleId, assignedBy })))
        .returning();
      return rows.map(mapUserRole);
    },
  };
}
