import { and, desc, eq, lt } from "drizzle-orm";

import type { Action, AuditLogEntry, Resource } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { auditLog } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapAuditLogEntry(row: typeof auditLog.$inferSelect): AuditLogEntry {
  return {
    id: row.id,
    tenantId: row.tenantId,
    userId: row.userId,
    resource: row.resource as Resource,
    action: row.action as Action,
    entityType: row.entityType,
    entityId: row.entityId,
    detail: row.detail as Record<string, unknown> | null,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    createdAt: row.createdAt,
  };
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface AuditLogRepository {
  /** Append a single audit entry. No update or delete methods — append-only by design. */
  append(id: string, entry: {
    tenantId: string;
    userId: string;
    resource: Resource;
    action: Action;
    entityType?: string;
    entityId?: string;
    detail?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<AuditLogEntry>;

  listByTenant(tenantId: string, options?: {
    cursor?: string;
    limit?: number;
    resource?: Resource;
  }): Promise<AuditLogEntry[]>;

  listByUser(userId: string, options?: {
    cursor?: string;
    limit?: number;
  }): Promise<AuditLogEntry[]>;

  getByEntity(tenantId: string, entityType: string, entityId: string): Promise<AuditLogEntry[]>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createAuditLogRepository(clients: DatabaseClients): AuditLogRepository {
  return {
    async append(id, entry) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(auditLog)
        .values({
          id,
          tenantId: entry.tenantId,
          userId: entry.userId,
          resource: entry.resource,
          action: entry.action,
          entityType: entry.entityType ?? null,
          entityId: entry.entityId ?? null,
          detail: entry.detail ?? null,
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
        })
        .returning();
      return mapAuditLogEntry(row);
    },

    async listByTenant(tenantId, options = {}) {
      const db = requireDatabase(clients);
      const limit = options.limit ?? 50;
      const conditions = [eq(auditLog.tenantId, tenantId)];
      if (options.resource) {
        conditions.push(eq(auditLog.resource, options.resource));
      }
      if (options.cursor) {
        conditions.push(lt(auditLog.id, options.cursor));
      }
      const rows = await db
        .select()
        .from(auditLog)
        .where(and(...conditions))
        .orderBy(desc(auditLog.createdAt))
        .limit(limit);
      return rows.map(mapAuditLogEntry);
    },

    async listByUser(userId, options = {}) {
      const db = requireDatabase(clients);
      const limit = options.limit ?? 50;
      const conditions = [eq(auditLog.userId, userId)];
      if (options.cursor) {
        conditions.push(lt(auditLog.id, options.cursor));
      }
      const rows = await db
        .select()
        .from(auditLog)
        .where(and(...conditions))
        .orderBy(desc(auditLog.createdAt))
        .limit(limit);
      return rows.map(mapAuditLogEntry);
    },

    async getByEntity(tenantId, entityType, entityId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(auditLog)
        .where(and(
          eq(auditLog.tenantId, tenantId),
          eq(auditLog.entityType, entityType),
          eq(auditLog.entityId, entityId),
        ))
        .orderBy(desc(auditLog.createdAt));
      return rows.map(mapAuditLogEntry);
    },
  };
}
