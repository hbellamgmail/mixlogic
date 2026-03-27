import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type {
  Mix,
  MixCatalogPage,
  MixCatalogQueryInput,
  MixCreateInput,
  MixUpdateInput,
  MixSpecs,
  PlantMix,
  PlantMixCreateInput,
  PlantMixUpdateInput,
  PlantMixMaterial,
  PlantMixMaterialInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { mixes, plantMixes, plantMixMaterials } from "../schema";
import type { ListOptions } from "./mappers";
import {
  retireUnifiedPricesByProduct,
  retireUnifiedPricesByProductScope,
  syncMixBasePrice,
  syncPlantMixPrice,
} from "./price-sync";

/* ------------------------------------------------------------------ */
/*  Mappers                                                            */
/* ------------------------------------------------------------------ */

function mapMix(row: typeof mixes.$inferSelect): Mix {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    code: row.code,
    name: row.name,
    businessLine: row.businessLine as Mix["businessLine"],
    status: row.status as Mix["status"],
    specs: row.specs as MixSpecs,
    specType: row.specType as Mix["specType"],
    dotSpec: row.dotSpec,
    category: row.category,
    tags: row.tags as string[],
    specialInstructions: row.specialInstructions,
    listPricePerUnit: row.listPricePerUnit != null ? Number(row.listPricePerUnit) : null,
    unitOfMeasure: row.unitOfMeasure as Mix["unitOfMeasure"],
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapPlantMix(row: typeof plantMixes.$inferSelect): PlantMix {
  return {
    id: row.id,
    tenantId: row.tenantId,
    plantId: row.plantId,
    mixId: row.mixId,
    plantMixCode: row.plantMixCode,
    materialCostPerUnit: row.materialCostPerUnit != null ? Number(row.materialCostPerUnit) : null,
    plantPricePerUnit: row.plantPricePerUnit != null ? Number(row.plantPricePerUnit) : null,
    available: row.available,
    seasonal: row.seasonal,
    seasonStart: row.seasonStart,
    seasonEnd: row.seasonEnd,
    dotApproved: row.dotApproved,
    dotJmfNumber: row.dotJmfNumber,
    dotApprovalExpiry: row.dotApprovalExpiry,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapPlantMixMaterial(row: typeof plantMixMaterials.$inferSelect): PlantMixMaterial {
  return {
    id: row.id,
    plantMixId: row.plantMixId,
    plantMaterialId: row.plantMaterialId,
    quantityPerUnit: Number(row.quantityPerUnit),
    quantityUom: row.quantityUom,
    sortOrder: row.sortOrder,
    notes: row.notes,
  };
}

/* ------------------------------------------------------------------ */
/*  Mix Repository                                                     */
/* ------------------------------------------------------------------ */

export interface MixConfigRepository {
  getById(mixId: string, tenantId: string): Promise<Mix | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Mix[]>;
  listCatalogPage(tenantId: string, input: MixCatalogQueryInput): Promise<MixCatalogPage>;
  create(id: string, tenantId: string, data: MixCreateInput): Promise<Mix>;
  update(mixId: string, tenantId: string, data: MixUpdateInput): Promise<Mix | null>;
  softDelete(mixId: string, tenantId: string): Promise<boolean>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createMixConfigRepository(clients: DatabaseClients): MixConfigRepository {
  return {
    async getById(mixId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(mixes)
        .where(and(eq(mixes.id, mixId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
        .limit(1);
      return row ? mapMix(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)];
      if (options?.cursor) conditions.push(gt(mixes.id, options.cursor));
      let query = db
        .select()
        .from(mixes)
        .where(and(...conditions))
        .orderBy(asc(mixes.sortOrder), asc(mixes.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapMix);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      // Build conditions
      const conditions = [eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)];
      if (input.businessLines?.length) {
        conditions.push(inArray(mixes.businessLine, input.businessLines));
      }
      if (input.statuses?.length) {
        conditions.push(inArray(mixes.status, input.statuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${mixes.code}) like ${pattern} escape '\\'`,
            sql`lower(${mixes.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${mixes.externalId}, '')) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${mixes.category}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      // Count total
      const [countRow] = await db
        .select({ value: count() })
        .from(mixes)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      // Fetch page
      const rows = await db
        .select()
        .from(mixes)
        .where(and(...conditions))
        .orderBy(asc(mixes.sortOrder), asc(mixes.name), asc(mixes.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapMix),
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
        .insert(mixes)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? null,
          code: data.code,
          name: data.name,
          businessLine: data.businessLine ?? "ready_mix",
          status: data.status ?? "active",
          specs: data.specs as MixSpecs,
          specType: data.specType ?? "performance",
          dotSpec: data.dotSpec ?? null,
          category: data.category ?? null,
          tags: data.tags ?? [],
          specialInstructions: data.specialInstructions ?? null,
          listPricePerUnit: data.listPricePerUnit != null ? String(data.listPricePerUnit) : null,
          unitOfMeasure: data.unitOfMeasure ?? "yd",
          sortOrder: data.sortOrder ?? 0,
        })
        .returning();
      // Dual-write: sync base-scope price to unified prices table
      if (data.listPricePerUnit != null) {
        try {
          await syncMixBasePrice(db, tenantId, id, data.listPricePerUnit);
        } catch (err) {
          console.warn("Price sync failed for mix create:", err);
        }
      }
      return mapMix(row);
    },

    async update(mixId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.code !== undefined) setData.code = data.code;
      if (data.name !== undefined) setData.name = data.name;
      if (data.businessLine !== undefined) setData.businessLine = data.businessLine;
      if (data.status !== undefined) setData.status = data.status;
      if (data.specs !== undefined) setData.specs = data.specs;
      if (data.specType !== undefined) setData.specType = data.specType;
      if (data.dotSpec !== undefined) setData.dotSpec = data.dotSpec ?? null;
      if (data.category !== undefined) setData.category = data.category ?? null;
      if (data.tags !== undefined) setData.tags = data.tags;
      if (data.specialInstructions !== undefined) setData.specialInstructions = data.specialInstructions ?? null;
      if (data.listPricePerUnit !== undefined) setData.listPricePerUnit = data.listPricePerUnit != null ? String(data.listPricePerUnit) : null;
      if (data.unitOfMeasure !== undefined) setData.unitOfMeasure = data.unitOfMeasure;
      if (data.sortOrder !== undefined) setData.sortOrder = data.sortOrder;
      const [row] = await db
        .update(mixes)
        .set(setData)
        .where(and(eq(mixes.id, mixId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
        .returning();
      if (!row) return null;
      // Dual-write: sync base-scope price to unified prices table
      if (data.listPricePerUnit !== undefined) {
        try {
          await syncMixBasePrice(db, tenantId, mixId, data.listPricePerUnit ?? null);
        } catch (err) {
          console.warn("Price sync failed for mix update:", err);
        }
      }
      return mapMix(row);
    },

    async softDelete(mixId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(mixes)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(mixes.id, mixId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByProduct(db, tenantId, "mix", mixId);
        } catch (err) {
          console.warn("Price cleanup failed for mix delete:", err);
        }
      }
      return !!row;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Plant Mix Repository                                               */
/* ------------------------------------------------------------------ */

export interface PlantMixRepository {
  getById(plantMixId: string, tenantId: string): Promise<PlantMix | null>;
  listByPlant(plantId: string, tenantId: string): Promise<PlantMix[]>;
  listByMix(mixId: string, tenantId: string): Promise<PlantMix[]>;
  create(id: string, tenantId: string, data: PlantMixCreateInput): Promise<PlantMix>;
  update(plantMixId: string, tenantId: string, data: PlantMixUpdateInput): Promise<PlantMix | null>;
  delete(plantMixId: string, tenantId: string): Promise<boolean>;
}

export function createPlantMixRepository(clients: DatabaseClients): PlantMixRepository {
  return {
    async getById(plantMixId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(plantMixes)
        .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId)))
        .limit(1);
      return row ? mapPlantMix(row) : null;
    },

    async listByPlant(plantId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantMixes)
        .where(and(eq(plantMixes.plantId, plantId), eq(plantMixes.tenantId, tenantId)))
        .orderBy(asc(plantMixes.plantMixCode));
      return rows.map(mapPlantMix);
    },

    async listByMix(mixId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantMixes)
        .where(and(eq(plantMixes.mixId, mixId), eq(plantMixes.tenantId, tenantId)))
        .orderBy(asc(plantMixes.plantMixCode));
      return rows.map(mapPlantMix);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(plantMixes)
        .values({
          id,
          tenantId,
          plantId: data.plantId,
          mixId: data.mixId,
          plantMixCode: data.plantMixCode,
          materialCostPerUnit: data.materialCostPerUnit != null ? String(data.materialCostPerUnit) : null,
          plantPricePerUnit: data.plantPricePerUnit != null ? String(data.plantPricePerUnit) : null,
          available: data.available ?? true,
          seasonal: data.seasonal ?? false,
          seasonStart: data.seasonStart ?? null,
          seasonEnd: data.seasonEnd ?? null,
          dotApproved: data.dotApproved ?? false,
          dotJmfNumber: data.dotJmfNumber ?? null,
          dotApprovalExpiry: data.dotApprovalExpiry ?? null,
        })
        .returning();
      // Dual-write: sync plant-scope price to unified prices table
      if (data.plantPricePerUnit != null) {
        try {
          await syncPlantMixPrice(db, tenantId, data.mixId, data.plantId, data.plantPricePerUnit);
        } catch (err) {
          console.warn("Price sync failed for plantMix create:", err);
        }
      }
      return mapPlantMix(row);
    },

    async update(plantMixId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.plantId !== undefined) setData.plantId = data.plantId;
      if (data.mixId !== undefined) setData.mixId = data.mixId;
      if (data.plantMixCode !== undefined) setData.plantMixCode = data.plantMixCode;
      if (data.materialCostPerUnit !== undefined) setData.materialCostPerUnit = data.materialCostPerUnit != null ? String(data.materialCostPerUnit) : null;
      if (data.plantPricePerUnit !== undefined) setData.plantPricePerUnit = data.plantPricePerUnit != null ? String(data.plantPricePerUnit) : null;
      if (data.available !== undefined) setData.available = data.available;
      if (data.seasonal !== undefined) setData.seasonal = data.seasonal;
      if (data.seasonStart !== undefined) setData.seasonStart = data.seasonStart ?? null;
      if (data.seasonEnd !== undefined) setData.seasonEnd = data.seasonEnd ?? null;
      if (data.dotApproved !== undefined) setData.dotApproved = data.dotApproved;
      if (data.dotJmfNumber !== undefined) setData.dotJmfNumber = data.dotJmfNumber ?? null;
      if (data.dotApprovalExpiry !== undefined) setData.dotApprovalExpiry = data.dotApprovalExpiry ?? null;
      const [row] = await db
        .update(plantMixes)
        .set(setData)
        .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId)))
        .returning();
      if (!row) return null;
      // Dual-write: sync plant-scope price to unified prices table
      if (data.plantPricePerUnit !== undefined) {
        try {
          await syncPlantMixPrice(
            db,
            tenantId,
            row.mixId,
            row.plantId,
            data.plantPricePerUnit ?? null,
          );
        } catch (err) {
          console.warn("Price sync failed for plantMix update:", err);
        }
      }
      return mapPlantMix(row);
    },

    async delete(plantMixId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .delete(plantMixes)
        .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByProductScope(db, tenantId, "mix", row.mixId, "plant", row.plantId);
        } catch (err) {
          console.warn("Price cleanup failed for plantMix delete:", err);
        }
      }
      return !!row;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Plant Mix Material Repository                                      */
/* ------------------------------------------------------------------ */

export interface PlantMixMaterialRepository {
  listByPlantMix(plantMixId: string): Promise<PlantMixMaterial[]>;
  replaceAll(plantMixId: string, items: (PlantMixMaterialInput & { id: string })[]): Promise<PlantMixMaterial[]>;
}

export function createPlantMixMaterialRepository(clients: DatabaseClients): PlantMixMaterialRepository {
  return {
    async listByPlantMix(plantMixId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantMixMaterials)
        .where(eq(plantMixMaterials.plantMixId, plantMixId))
        .orderBy(asc(plantMixMaterials.sortOrder));
      return rows.map(mapPlantMixMaterial);
    },

    async replaceAll(plantMixId, items) {
      const db = requireDatabase(clients);
      // Delete existing recipe lines and replace
      await db.delete(plantMixMaterials).where(eq(plantMixMaterials.plantMixId, plantMixId));
      if (items.length === 0) return [];
      const rows = await db
        .insert(plantMixMaterials)
        .values(
          items.map((item) => ({
            id: item.id,
            plantMixId,
            plantMaterialId: item.plantMaterialId,
            quantityPerUnit: String(item.quantityPerUnit),
            quantityUom: item.quantityUom,
            sortOrder: item.sortOrder ?? 0,
            notes: item.notes ?? null,
          })),
        )
        .returning();
      return rows.map(mapPlantMixMaterial);
    },
  };
}
