import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type { Extra, ExtraCatalogPage, ExtraCatalogQueryInput, ExtraCreateInput, ExtraUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { extras } from "../schema";
import type { ListOptions } from "./mappers";
import { retireUnifiedPricesByProduct, syncExtraBasePrice } from "./price-sync";
import { createLogger } from "@dcop/shared";

const logger = createLogger("extra-config");

function mapExtra(row: typeof extras.$inferSelect): Extra {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    code: row.code,
    name: row.name,
    extraType: row.extraType as Extra["extraType"],
    scope: row.scope as Extra["scope"],
    status: row.status as Extra["status"],
    calcMethod: row.calcMethod as Extra["calcMethod"],
    calcRate: Number(row.calcRate),
    calcThreshold: row.calcThreshold != null ? Number(row.calcThreshold) : null,
    trigger: row.trigger as Extra["trigger"],
    appliesOnDays: row.appliesOnDays,
    appliesAfterHour: row.appliesAfterHour,
    appliesBeforeHour: row.appliesBeforeHour,
    waivable: row.waivable,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface ExtraConfigRepository {
  getById(extraId: string, tenantId: string): Promise<Extra | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Extra[]>;
  listCatalogPage(tenantId: string, input: ExtraCatalogQueryInput): Promise<ExtraCatalogPage>;
  create(id: string, tenantId: string, data: ExtraCreateInput): Promise<Extra>;
  update(extraId: string, tenantId: string, data: ExtraUpdateInput): Promise<Extra | null>;
  softDelete(extraId: string, tenantId: string): Promise<boolean>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createExtraConfigRepository(clients: DatabaseClients): ExtraConfigRepository {
  return {
    async getById(extraId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(extras)
        .where(and(eq(extras.id, extraId), eq(extras.tenantId, tenantId), isNull(extras.deletedAt)))
        .limit(1);
      return row ? mapExtra(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(extras.tenantId, tenantId), isNull(extras.deletedAt)];
      if (options?.cursor) conditions.push(gt(extras.id, options.cursor));
      let query = db
        .select()
        .from(extras)
        .where(and(...conditions))
        .orderBy(asc(extras.sortOrder), asc(extras.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapExtra);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(extras.tenantId, tenantId), isNull(extras.deletedAt)];
      if (input.extraTypes?.length) {
        conditions.push(inArray(extras.extraType, input.extraTypes));
      }
      if (input.statuses?.length) {
        conditions.push(inArray(extras.status, input.statuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${extras.code}) like ${pattern} escape '\\'`,
            sql`lower(${extras.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${extras.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(extras)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(extras)
        .where(and(...conditions))
        .orderBy(asc(extras.sortOrder), asc(extras.name), asc(extras.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapExtra),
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
        .insert(extras)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? null,
          code: data.code,
          name: data.name,
          extraType: data.extraType,
          status: data.status ?? "active",
          calcMethod: data.calcMethod,
          calcRate: String(data.calcRate),
          calcThreshold: data.calcThreshold != null ? String(data.calcThreshold) : null,
          trigger: data.trigger,
          appliesOnDays: data.appliesOnDays ?? null,
          appliesAfterHour: data.appliesAfterHour ?? null,
          appliesBeforeHour: data.appliesBeforeHour ?? null,
          waivable: data.waivable ?? true,
          sortOrder: data.sortOrder ?? 0,
        })
        .returning();
      // Dual-write: sync base-scope price to unified prices table
      try {
        await syncExtraBasePrice(db, tenantId, id, data.calcRate, data.calcMethod, data.calcThreshold ?? null);
      } catch (err) {
        logger.warn("Price sync failed for extra create:", err);
      }
      return mapExtra(row);
    },

    async update(extraId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.code !== undefined) setData.code = data.code;
      if (data.name !== undefined) setData.name = data.name;
      if (data.extraType !== undefined) setData.extraType = data.extraType;
      if (data.status !== undefined) setData.status = data.status;
      if (data.calcMethod !== undefined) setData.calcMethod = data.calcMethod;
      if (data.calcRate !== undefined) setData.calcRate = String(data.calcRate);
      if (data.calcThreshold !== undefined) setData.calcThreshold = data.calcThreshold != null ? String(data.calcThreshold) : null;
      if (data.trigger !== undefined) setData.trigger = data.trigger;
      if (data.appliesOnDays !== undefined) setData.appliesOnDays = data.appliesOnDays ?? null;
      if (data.appliesAfterHour !== undefined) setData.appliesAfterHour = data.appliesAfterHour ?? null;
      if (data.appliesBeforeHour !== undefined) setData.appliesBeforeHour = data.appliesBeforeHour ?? null;
      if (data.waivable !== undefined) setData.waivable = data.waivable;
      if (data.sortOrder !== undefined) setData.sortOrder = data.sortOrder;
      const [row] = await db
        .update(extras)
        .set(setData)
        .where(and(eq(extras.id, extraId), eq(extras.tenantId, tenantId), isNull(extras.deletedAt)))
        .returning();
      if (!row) return null;
      // Dual-write: sync base-scope price using the full returned row values
      if (data.calcRate !== undefined || data.calcMethod !== undefined || data.calcThreshold !== undefined) {
        try {
          await syncExtraBasePrice(
            db,
            tenantId,
            extraId,
            Number(row.calcRate),
            row.calcMethod,
            row.calcThreshold != null ? Number(row.calcThreshold) : null,
          );
        } catch (err) {
          logger.warn("Price sync failed for extra update:", err);
        }
      }
      return mapExtra(row);
    },

    async softDelete(extraId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(extras)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(extras.id, extraId), eq(extras.tenantId, tenantId), isNull(extras.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByProduct(db, tenantId, "extra", extraId);
        } catch (err) {
          logger.warn("Price cleanup failed for extra delete:", err);
        }
      }
      return !!row;
    },
  };
}
