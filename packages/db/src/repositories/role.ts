import crypto from "node:crypto";

import { and, eq, isNull } from "drizzle-orm";

import type { Role, RoleCreateInput, RoleUpdateInput } from "@dcop/types";
import { PRESET_ROLES } from "@dcop/shared";

import { requireDatabase, type DatabaseClients } from "../client";
import { roles } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapRole(row: typeof roles.$inferSelect): Role {
  return {
    id: row.id,
    tenantId: row.tenantId,
    slug: row.slug,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    permissions: row.permissions ?? {},
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function generateRoleId(): string {
  return `role_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface RoleRepository {
  getById(roleId: string, tenantId: string): Promise<Role | null>;
  getBySlug(tenantId: string, slug: string): Promise<Role | null>;
  listByTenant(tenantId: string): Promise<Role[]>;
  listSystemRoles(tenantId: string): Promise<Role[]>;
  create(id: string, tenantId: string, data: RoleCreateInput): Promise<Role>;
  update(roleId: string, tenantId: string, data: RoleUpdateInput): Promise<Role | null>;
  softDelete(roleId: string, tenantId: string): Promise<boolean>;
  /** Insert the 8 preset roles for a tenant. Idempotent (skips existing). */
  seedPresetRoles(tenantId: string): Promise<Role[]>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createRoleRepository(clients: DatabaseClients): RoleRepository {
  return {
    async getById(roleId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(roles)
        .where(and(eq(roles.id, roleId), eq(roles.tenantId, tenantId), isNull(roles.deletedAt)))
        .limit(1);
      return row ? mapRole(row) : null;
    },

    async getBySlug(tenantId, slug) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(roles)
        .where(and(eq(roles.tenantId, tenantId), eq(roles.slug, slug), isNull(roles.deletedAt)))
        .limit(1);
      return row ? mapRole(row) : null;
    },

    async listByTenant(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(roles)
        .where(and(eq(roles.tenantId, tenantId), isNull(roles.deletedAt)));
      return rows.map(mapRole);
    },

    async listSystemRoles(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(roles)
        .where(and(eq(roles.tenantId, tenantId), eq(roles.isSystem, true), isNull(roles.deletedAt)));
      return rows.map(mapRole);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(roles)
        .values({
          id,
          tenantId,
          slug: data.slug,
          name: data.name,
          description: data.description ?? null,
          isSystem: false,
          permissions: data.permissions,
        })
        .returning();
      return mapRole(row);
    },

    async update(roleId, tenantId, data) {
      const db = requireDatabase(clients);
      // Check if system role
      const [existing] = await db
        .select({ isSystem: roles.isSystem })
        .from(roles)
        .where(and(eq(roles.id, roleId), eq(roles.tenantId, tenantId), isNull(roles.deletedAt)))
        .limit(1);
      if (!existing) return null;
      if (existing.isSystem) {
        throw new Error("Cannot modify a system role.");
      }
      const [row] = await db
        .update(roles)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(roles.id, roleId), eq(roles.tenantId, tenantId), isNull(roles.deletedAt)))
        .returning();
      return row ? mapRole(row) : null;
    },

    async softDelete(roleId, tenantId) {
      const db = requireDatabase(clients);
      // Check if system role
      const [existing] = await db
        .select({ isSystem: roles.isSystem })
        .from(roles)
        .where(and(eq(roles.id, roleId), eq(roles.tenantId, tenantId), isNull(roles.deletedAt)))
        .limit(1);
      if (!existing) return false;
      if (existing.isSystem) {
        throw new Error("Cannot delete a system role.");
      }
      const [row] = await db
        .update(roles)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(roles.id, roleId), eq(roles.tenantId, tenantId), isNull(roles.deletedAt)))
        .returning();
      return !!row;
    },

    async seedPresetRoles(tenantId) {
      const db = requireDatabase(clients);
      const values = Object.values(PRESET_ROLES).map((preset) => ({
        id: generateRoleId(),
        tenantId,
        slug: preset.slug,
        name: preset.name,
        description: preset.description,
        isSystem: true,
        permissions: preset.permissions,
      }));
      const rows = await db
        .insert(roles)
        .values(values)
        .onConflictDoNothing({ target: [roles.tenantId, roles.slug] })
        .returning();
      return rows.map(mapRole);
    },
  };
}
