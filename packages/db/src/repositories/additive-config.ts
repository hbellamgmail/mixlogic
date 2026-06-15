import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type { Additive, AdditiveCatalogPage, AdditiveCatalogQueryInput, AdditiveCreateInput, AdditiveUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { additives } from "../schema";
import type { ListOptions } from "./mappers";
import { retireUnifiedPricesByProduct, syncAdditiveBasePrice } from "./price-sync";
import { createLogger } from "@dcop/shared";

const logger = createLogger("additive-config");

function mapAdditive(row: typeof additives.$inferSelect): Additive {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    code: row.code,
    name: row.name,
    status: row.status as Additive["status"],
    defaultMaterialId: row.defaultMaterialId,
    defaultDosage: row.defaultDosage,
    unitOfMeasure: row.unitOfMeasure,
    pricePerUnit: Number(row.pricePerUnit),
    compatibleMixIds: row.compatibleMixIds,
    affectsDrumTime: row.affectsDrumTime,
    drumTimeAdjustMin: row.drumTimeAdjustMin,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface AdditiveConfigRepository {
  getById(additiveId: string, tenantId: string): Promise<Additive | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Additive[]>;
  listCatalogPage(tenantId: string, input: AdditiveCatalogQueryInput): Promise<AdditiveCatalogPage>;
  create(id: string, tenantId: string, data: AdditiveCreateInput): Promise<Additive>;
  update(additiveId: string, tenantId: string, data: AdditiveUpdateInput): Promise<Additive | null>;
  softDelete(additiveId: string, tenantId: string): Promise<boolean>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createAdditiveConfigRepository(clients: DatabaseClients): AdditiveConfigRepository {
  return {
    async getById(additiveId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(additives)
        .where(and(eq(additives.id, additiveId), eq(additives.tenantId, tenantId), isNull(additives.deletedAt)))
        .limit(1);
      return row ? mapAdditive(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(additives.tenantId, tenantId), isNull(additives.deletedAt)];
      if (options?.cursor) conditions.push(gt(additives.id, options.cursor));
      let query = db
        .select()
        .from(additives)
        .where(and(...conditions))
        .orderBy(asc(additives.sortOrder), asc(additives.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapAdditive);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(additives.tenantId, tenantId), isNull(additives.deletedAt)];
      if (input.statuses?.length) {
        conditions.push(inArray(additives.status, input.statuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${additives.code}) like ${pattern} escape '\\'`,
            sql`lower(${additives.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${additives.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(additives)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(additives)
        .where(and(...conditions))
        .orderBy(asc(additives.sortOrder), asc(additives.name), asc(additives.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapAdditive),
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(additives)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? null,
          code: data.code,
          name: data.name,
          status: data.status ?? "active",
          defaultMaterialId: data.defaultMaterialId ?? null,
          defaultDosage: data.defaultDosage ?? null,
          unitOfMeasure: data.unitOfMeasure,
          pricePerUnit: String(data.pricePerUnit),
          compatibleMixIds: data.compatibleMixIds ?? null,
          affectsDrumTime: data.affectsDrumTime ?? false,
          drumTimeAdjustMin: data.drumTimeAdjustMin ?? null,
          sortOrder: data.sortOrder ?? 0,
        })
        .returning();
      // Dual-write: sync base-scope price to unified prices table
      try {
        await syncAdditiveBasePrice(db, tenantId, id, data.pricePerUnit);
      } catch (err) {
        logger.warn("Price sync failed for additive create:", err);
      }
      return mapAdditive(row);
    },

    async update(additiveId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.code !== undefined) setData.code = data.code;
      if (data.name !== undefined) setData.name = data.name;
      if (data.status !== undefined) setData.status = data.status;
      if (data.defaultMaterialId !== undefined) setData.defaultMaterialId = data.defaultMaterialId ?? null;
      if (data.defaultDosage !== undefined) setData.defaultDosage = data.defaultDosage ?? null;
      if (data.unitOfMeasure !== undefined) setData.unitOfMeasure = data.unitOfMeasure;
      if (data.pricePerUnit !== undefined) setData.pricePerUnit = String(data.pricePerUnit);
      if (data.compatibleMixIds !== undefined) setData.compatibleMixIds = data.compatibleMixIds ?? null;
      if (data.affectsDrumTime !== undefined) setData.affectsDrumTime = data.affectsDrumTime;
      if (data.drumTimeAdjustMin !== undefined) setData.drumTimeAdjustMin = data.drumTimeAdjustMin ?? null;
      if (data.sortOrder !== undefined) setData.sortOrder = data.sortOrder;
      const [row] = await db
        .update(additives)
        .set(setData)
        .where(and(eq(additives.id, additiveId), eq(additives.tenantId, tenantId), isNull(additives.deletedAt)))
        .returning();
      if (!row) return null;
      // Dual-write: sync base-scope price to unified prices table
      if (data.pricePerUnit !== undefined) {
        try {
          await syncAdditiveBasePrice(db, tenantId, additiveId, data.pricePerUnit);
        } catch (err) {
          logger.warn("Price sync failed for additive update:", err);
        }
      }
      return mapAdditive(row);
    },

    async softDelete(additiveId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(additives)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(additives.id, additiveId), eq(additives.tenantId, tenantId), isNull(additives.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByProduct(db, tenantId, "additive", additiveId);
        } catch (err) {
          logger.warn("Price cleanup failed for additive delete:", err);
        }
      }
      return !!row;
    },
  };
}
