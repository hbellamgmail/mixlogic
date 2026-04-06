import { and, eq } from "drizzle-orm";

import type {
  MembershipCreateInput,
  MembershipUpdateInput,
  RoleChangeInput,
  TenantMembership,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { tenantMemberships } from "../schema";

function mapMembership(row: typeof tenantMemberships.$inferSelect): TenantMembership {
  return {
    id: row.id,
    tenantId: row.tenantId,
    userId: row.userId,
    role: row.role as TenantMembership["role"],
    invitedBy: row.invitedBy,
    invitedAt: row.invitedAt,
    acceptedAt: row.acceptedAt,
    status: row.status as TenantMembership["status"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface TenantMembershipRepository {
  getById(membershipId: string, tenantId: string): Promise<TenantMembership | null>;
  getByTenantAndUser(tenantId: string, userId: string): Promise<TenantMembership | null>;
  listByTenant(tenantId: string): Promise<TenantMembership[]>;
  listByUser(userId: string): Promise<TenantMembership[]>;
  create(id: string, tenantId: string, data: MembershipCreateInput, invitedBy: string | null): Promise<TenantMembership>;
  activatePendingForUser(userId: string): Promise<TenantMembership[]>;
  reinvite(membershipId: string, tenantId: string, invitedBy: string | null): Promise<TenantMembership | null>;
  updateStatus(membershipId: string, tenantId: string, data: MembershipUpdateInput): Promise<TenantMembership | null>;
  changeRole(membershipId: string, tenantId: string, data: RoleChangeInput): Promise<TenantMembership | null>;
}

export function createMembershipRepository(clients: DatabaseClients): TenantMembershipRepository {
  return {
    async getById(membershipId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(tenantMemberships)
        .where(and(eq(tenantMemberships.id, membershipId), eq(tenantMemberships.tenantId, tenantId)))
        .limit(1);
      return row ? mapMembership(row) : null;
    },

    async getByTenantAndUser(tenantId, userId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(tenantMemberships)
        .where(and(
          eq(tenantMemberships.tenantId, tenantId),
          eq(tenantMemberships.userId, userId),
        ))
        .limit(1);
      return row ? mapMembership(row) : null;
    },

    async listByTenant(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tenantMemberships)
        .where(eq(tenantMemberships.tenantId, tenantId));
      return rows.map(mapMembership);
    },

    async listByUser(userId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(tenantMemberships)
        .where(eq(tenantMemberships.userId, userId));
      return rows.map(mapMembership);
    },

    async create(id, tenantId, data, invitedBy) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(tenantMemberships)
        .values({
          id,
          tenantId,
          userId: data.userId,
          role: data.role,
          invitedBy,
          status: "pending",
        })
        .returning();
      return mapMembership(row);
    },

    async activatePendingForUser(userId) {
      const db = requireDatabase(clients);
      const rows = await db
        .update(tenantMemberships)
        .set({
          status: "active",
          acceptedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(tenantMemberships.userId, userId), eq(tenantMemberships.status, "pending")))
        .returning();
      return rows.map(mapMembership);
    },

    async reinvite(membershipId, tenantId, invitedBy) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenantMemberships)
        .set({
          status: "pending",
          invitedBy,
          invitedAt: new Date(),
          acceptedAt: null,
          updatedAt: new Date(),
        })
        .where(and(eq(tenantMemberships.id, membershipId), eq(tenantMemberships.tenantId, tenantId)))
        .returning();
      return row ? mapMembership(row) : null;
    },

    async updateStatus(membershipId, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenantMemberships)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(tenantMemberships.id, membershipId), eq(tenantMemberships.tenantId, tenantId)))
        .returning();
      return row ? mapMembership(row) : null;
    },

    async changeRole(membershipId, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenantMemberships)
        .set({ role: data.role, updatedAt: new Date() })
        .where(and(eq(tenantMemberships.id, membershipId), eq(tenantMemberships.tenantId, tenantId)))
        .returning();
      return row ? mapMembership(row) : null;
    },
  };
}
