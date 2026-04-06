import { and, eq, inArray, isNull } from "drizzle-orm";

import type { User, UserCreateInput, UserUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { tenantMemberships, users } from "../schema";

function mapUser(row: typeof users.$inferSelect): User {
  return {
    id: row.id,
    workosUserId: row.workosUserId,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatarUrl,
    status: row.status as User["status"],
    platformRole: row.platformRole as User["platformRole"],
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface UserRepository {
  getById(userId: string): Promise<User | null>;
  getByEmail(email: string): Promise<User | null>;
  getByWorkosId(workosUserId: string): Promise<User | null>;
  create(id: string, data: UserCreateInput): Promise<User>;
  update(userId: string, data: UserUpdateInput): Promise<User | null>;
  /** Link a WorkOS user ID and update login metadata. Used during WorkOS auth provisioning. */
  linkWorkosUser(userId: string, workosUserId: string, data?: { name?: string; avatarUrl?: string | null }): Promise<User | null>;
  listByTenant(tenantId: string): Promise<User[]>;
}

export function createUserRepository(clients: DatabaseClients): UserRepository {
  return {
    async getById(userId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, userId), isNull(users.deletedAt)))
        .limit(1);
      return row ? mapUser(row) : null;
    },

    async getByEmail(email) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(users)
        .where(and(eq(users.email, email), isNull(users.deletedAt)))
        .limit(1);
      return row ? mapUser(row) : null;
    },

    async getByWorkosId(workosUserId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(users)
        .where(and(eq(users.workosUserId, workosUserId), isNull(users.deletedAt)))
        .limit(1);
      return row ? mapUser(row) : null;
    },

    async create(id, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(users)
        .values({
          id,
          email: data.email,
          name: data.name,
          avatarUrl: data.avatarUrl ?? null,
          workosUserId: data.workosUserId ?? null,
          status: "active",
        })
        .returning();
      return mapUser(row);
    },

    async linkWorkosUser(userId, workosUserId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(users)
        .set({
          workosUserId,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
          ...(data?.name ? { name: data.name } : {}),
          ...(data?.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        })
        .where(and(eq(users.id, userId), isNull(users.deletedAt)))
        .returning();
      return row ? mapUser(row) : null;
    },

    async update(userId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(users)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(users.id, userId), isNull(users.deletedAt)))
        .returning();
      return row ? mapUser(row) : null;
    },

    async listByTenant(tenantId) {
      const db = requireDatabase(clients);
      const memberUserIds = db
        .select({ userId: tenantMemberships.userId })
        .from(tenantMemberships)
        .where(eq(tenantMemberships.tenantId, tenantId));
      const rows = await db
        .select()
        .from(users)
        .where(and(inArray(users.id, memberUserIds), isNull(users.deletedAt)));
      return rows.map(mapUser);
    },
  };
}
