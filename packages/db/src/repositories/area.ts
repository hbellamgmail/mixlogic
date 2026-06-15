import { and, asc, eq, gt, isNull } from "drizzle-orm";

import type { Area, AreaCreateInput, AreaUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { areas } from "../schema";
import type { ListOptions } from "./mappers";
import { retireUnifiedPricesByScope } from "./price-sync";
import { createLogger } from "@dcop/shared";

const logger = createLogger("area-config");

function mapArea(row: typeof areas.$inferSelect): Area {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    externalId: row.externalId,
    status: row.status as Area["status"],
    description: row.description,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface AreaRepository {
  getById(areaId: string, tenantId: string): Promise<Area | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Area[]>;
  create(id: string, tenantId: string, data: AreaCreateInput): Promise<Area>;
  update(areaId: string, tenantId: string, data: AreaUpdateInput): Promise<Area | null>;
  softDelete(areaId: string, tenantId: string): Promise<boolean>;
}

export function createAreaRepository(clients: DatabaseClients): AreaRepository {
  return {
    async getById(areaId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(areas)
        .where(and(eq(areas.id, areaId), eq(areas.tenantId, tenantId), isNull(areas.deletedAt)))
        .limit(1);
      return row ? mapArea(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(areas.tenantId, tenantId), isNull(areas.deletedAt)];
      if (options?.cursor) conditions.push(gt(areas.id, options.cursor));
      let query = db
        .select()
        .from(areas)
        .where(and(...conditions))
        .orderBy(asc(areas.sortOrder), asc(areas.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapArea);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(areas)
        .values({
          id,
          tenantId,
          name: data.name,
          externalId: data.externalId ?? null,
          status: data.status,
          description: data.description ?? null,
          sortOrder: data.sortOrder ?? 0,
        })
        .returning();
      return mapArea(row);
    },

    async update(areaId, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(areas)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(areas.id, areaId), eq(areas.tenantId, tenantId), isNull(areas.deletedAt)))
        .returning();
      return row ? mapArea(row) : null;
    },

    async softDelete(areaId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(areas)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(areas.id, areaId), eq(areas.tenantId, tenantId), isNull(areas.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByScope(db, tenantId, "area", areaId);
        } catch (err) {
          logger.warn("Price cleanup failed for area delete:", err);
        }
      }
      return !!row;
    },
  };
}
