import { and, asc, count, eq, gt, inArray, isNull, or, sql, type SQL } from "drizzle-orm";

import type {
  Mix,
  MixCatalogPage,
  MixCatalogQueryInput,
  MixCatalogSummary,
  MixCreateInput,
  MixRecipeComparison,
  MixRecipeMaterialRow,
  MixUpdateInput,
  MixSpecs,
  PlantMix,
  PlantMixCreateInput,
  PlantMixUpdateInput,
  PlantMixMaterial,
  PlantMixMaterialInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { materials, mixes, plantMaterials, plantMixes, plantMixMaterials, plants } from "../schema";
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
    deletedAt: row.deletedAt,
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
  getCatalogSummary(tenantId: string): Promise<MixCatalogSummary>;
  getRecipeComparison(mixId: string, tenantId: string, scopedPlantIds?: string[]): Promise<MixRecipeComparison | null>;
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

    async getCatalogSummary(tenantId) {
      const db = requireDatabase(clients);
      const baseConditions: SQL[] = [eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)];
      const countWhere = async (extraConditions: SQL[] = []) => {
        const [row] = await db
          .select({ value: count() })
          .from(mixes)
          .where(and(...baseConditions, ...extraConditions));
        return Number(row?.value ?? 0);
      };

      const [total, readyMix, asphalt, active, withPrice] = await Promise.all([
        countWhere(),
        countWhere([eq(mixes.businessLine, "ready_mix")]),
        countWhere([eq(mixes.businessLine, "asphalt")]),
        countWhere([eq(mixes.status, "active")]),
        countWhere([sql`${mixes.listPricePerUnit} is not null`]),
      ]);

      return { total, readyMix, asphalt, active, withPrice };
    },

    async getRecipeComparison(mixId, tenantId, scopedPlantIds) {
      const db = requireDatabase(clients);
      const [mixRow] = await db
        .select({ id: mixes.id })
        .from(mixes)
        .where(and(eq(mixes.id, mixId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
        .limit(1);
      if (!mixRow) return null;
      if (scopedPlantIds && scopedPlantIds.length === 0) {
        return { mixId, plantRecipes: [] };
      }

      const plantScopeCondition = scopedPlantIds?.length
        ? inArray(plantMixes.plantId, scopedPlantIds)
        : undefined;

      const plantRows = await db
        .select({
          plantMix: plantMixes,
          plantName: plants.name,
        })
        .from(plantMixes)
        .innerJoin(
          plants,
          and(
            eq(plantMixes.plantId, plants.id),
            eq(plants.tenantId, tenantId),
            isNull(plants.deletedAt),
          ),
        )
        .where(and(eq(plantMixes.mixId, mixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt), plantScopeCondition))
        .orderBy(asc(plants.name), asc(plantMixes.plantMixCode), asc(plantMixes.id));

      if (plantRows.length === 0) {
        return { mixId, plantRecipes: [] };
      }

      const recipeRows = await db
        .select({
          id: plantMixMaterials.id,
          plantMixId: plantMixMaterials.plantMixId,
          plantMaterialId: plantMixMaterials.plantMaterialId,
          materialId: plantMaterials.materialId,
          materialName: materials.name,
          materialCode: materials.code,
          materialType: materials.materialType,
          quantityPerUnit: plantMixMaterials.quantityPerUnit,
          quantityUom: plantMixMaterials.quantityUom,
          sortOrder: plantMixMaterials.sortOrder,
          notes: plantMixMaterials.notes,
        })
        .from(plantMixMaterials)
        .innerJoin(plantMixes, eq(plantMixMaterials.plantMixId, plantMixes.id))
        .innerJoin(
          plantMaterials,
          and(
            eq(plantMixMaterials.plantMaterialId, plantMaterials.id),
            eq(plantMaterials.tenantId, tenantId),
            eq(plantMaterials.plantId, plantMixes.plantId),
            isNull(plantMaterials.deletedAt),
          ),
        )
        .innerJoin(
          materials,
          and(
            eq(plantMaterials.materialId, materials.id),
            eq(materials.tenantId, tenantId),
            isNull(materials.deletedAt),
          ),
        )
        .where(and(eq(plantMixes.mixId, mixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt), plantScopeCondition))
        .orderBy(asc(plantMixMaterials.sortOrder), asc(materials.name), asc(plantMixMaterials.id));

      const materialsByPlantMix = new Map<string, MixRecipeMaterialRow[]>();
      for (const row of recipeRows) {
        const line: MixRecipeMaterialRow = {
          id: row.id,
          plantMixId: row.plantMixId,
          plantMaterialId: row.plantMaterialId,
          materialId: row.materialId,
          materialName: row.materialName,
          materialCode: row.materialCode,
          materialType: row.materialType as MixRecipeMaterialRow["materialType"],
          quantityPerUnit: Number(row.quantityPerUnit),
          quantityUom: row.quantityUom,
          sortOrder: row.sortOrder,
          notes: row.notes,
        };
        const existing = materialsByPlantMix.get(row.plantMixId) ?? [];
        existing.push(line);
        materialsByPlantMix.set(row.plantMixId, existing);
      }

      return {
        mixId,
        plantRecipes: plantRows.map((row) => {
          const recipeMaterials = materialsByPlantMix.get(row.plantMix.id) ?? [];
          return {
            plantMix: mapPlantMix(row.plantMix),
            plantName: row.plantName,
            materialCount: recipeMaterials.length,
            materials: recipeMaterials,
          };
        }),
      };
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const row = await db.transaction(async (tx) => {
        const [created] = await tx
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

        if (data.listPricePerUnit != null) {
          await syncMixBasePrice(tx, tenantId, id, data.listPricePerUnit);
        }

        return created;
      });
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
      const row = await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(mixes)
          .set(setData)
          .where(and(eq(mixes.id, mixId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
          .returning();
        if (!updated) return null;

        if (data.listPricePerUnit !== undefined) {
          await syncMixBasePrice(tx, tenantId, mixId, data.listPricePerUnit ?? null);
        }

        return updated;
      });
      if (!row) return null;
      return mapMix(row);
    },

    async softDelete(mixId, tenantId) {
      const db = requireDatabase(clients);
      const row = await db.transaction(async (tx) => {
        const [deleted] = await tx
          .update(mixes)
          .set({ deletedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(mixes.id, mixId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
          .returning();
        if (!deleted) return null;
        await retireUnifiedPricesByProduct(tx, tenantId, "mix", mixId);
        return deleted;
      });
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
  listByMix(mixId: string, tenantId: string, scopedPlantIds?: string[]): Promise<PlantMix[]>;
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
        .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt)))
        .limit(1);
      return row ? mapPlantMix(row) : null;
    },

    async listByPlant(plantId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select({ plantMix: plantMixes })
        .from(plantMixes)
        .innerJoin(
          mixes,
          and(
            eq(plantMixes.mixId, mixes.id),
            eq(mixes.tenantId, tenantId),
            isNull(mixes.deletedAt),
          ),
        )
        .where(and(eq(plantMixes.plantId, plantId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt)))
        .orderBy(asc(plantMixes.plantMixCode));
      return rows.map((row) => mapPlantMix(row.plantMix));
    },

    async listByMix(mixId, tenantId, scopedPlantIds) {
      const db = requireDatabase(clients);
      if (scopedPlantIds && scopedPlantIds.length === 0) return [];
      const plantScopeCondition = scopedPlantIds?.length
        ? inArray(plantMixes.plantId, scopedPlantIds)
        : undefined;
      const rows = await db
        .select({ plantMix: plantMixes })
        .from(plantMixes)
        .innerJoin(
          plants,
          and(
            eq(plantMixes.plantId, plants.id),
            eq(plants.tenantId, tenantId),
            isNull(plants.deletedAt),
          ),
        )
        .where(and(eq(plantMixes.mixId, mixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt), plantScopeCondition))
        .orderBy(asc(plantMixes.plantMixCode));
      return rows.map((row) => mapPlantMix(row.plantMix));
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const row = await db.transaction(async (tx) => {
        const [created] = await tx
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

        if (data.plantPricePerUnit != null) {
          await syncPlantMixPrice(tx, tenantId, data.mixId, data.plantId, data.plantPricePerUnit);
        }

        return created;
      });
      return mapPlantMix(row);
    },

    async update(plantMixId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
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
      const row = await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(plantMixes)
          .set(setData)
          .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt)))
          .returning();
        if (!updated) return null;

        if (data.plantPricePerUnit !== undefined) {
          await syncPlantMixPrice(
            tx,
            tenantId,
            updated.mixId,
            updated.plantId,
            data.plantPricePerUnit ?? null,
          );
        }

        return updated;
      });
      if (!row) return null;
      return mapPlantMix(row);
    },

    async delete(plantMixId, tenantId) {
      const db = requireDatabase(clients);
      const row = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(plantMixes)
          .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt)))
          .limit(1);
        if (!existing) return null;

        // Soft-delete the plant recipe; leave its recipe lines intact for recoverability
        // (they are unreachable while the parent is soft-deleted, restored with it).
        const [deleted] = await tx
          .update(plantMixes)
          .set({ deletedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(plantMixes.id, plantMixId), eq(plantMixes.tenantId, tenantId), isNull(plantMixes.deletedAt)))
          .returning();
        if (!deleted) return null;

        await retireUnifiedPricesByProductScope(tx, tenantId, "mix", existing.mixId, "plant", existing.plantId);
        return deleted;
      });
      return !!row;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Plant Mix Material Repository                                      */
/* ------------------------------------------------------------------ */

export interface PlantMixMaterialRepository {
  listByPlantMix(plantMixId: string, tenantId: string): Promise<PlantMixMaterial[]>;
  replaceAll(plantMix: PlantMix, tenantId: string, items: (PlantMixMaterialInput & { id: string })[]): Promise<PlantMixMaterial[]>;
}

export function createPlantMixMaterialRepository(clients: DatabaseClients): PlantMixMaterialRepository {
  return {
    async listByPlantMix(plantMixId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select({ item: plantMixMaterials })
        .from(plantMixMaterials)
        .innerJoin(plantMixes, eq(plantMixMaterials.plantMixId, plantMixes.id))
        .where(and(eq(plantMixMaterials.plantMixId, plantMixId), eq(plantMixes.tenantId, tenantId)))
        .orderBy(asc(plantMixMaterials.sortOrder));
      return rows.map((row) => mapPlantMixMaterial(row.item));
    },

    async replaceAll(plantMix, tenantId, items) {
      const db = requireDatabase(clients);
      const plantMaterialIds = items.map((item) => item.plantMaterialId);
      const uniquePlantMaterialIds = new Set(plantMaterialIds);
      if (uniquePlantMaterialIds.size !== plantMaterialIds.length) {
        throw new Error("Recipe cannot contain duplicate plant materials.");
      }

      const rows = await db.transaction(async (tx) => {
        if (plantMaterialIds.length > 0) {
          const validRows = await tx
            .select({ id: plantMaterials.id })
            .from(plantMaterials)
            .innerJoin(
              materials,
              and(
                eq(plantMaterials.materialId, materials.id),
                eq(materials.tenantId, tenantId),
                isNull(materials.deletedAt),
              ),
            )
            .where(
              and(
                eq(plantMaterials.tenantId, tenantId),
                eq(plantMaterials.plantId, plantMix.plantId),
                inArray(plantMaterials.id, plantMaterialIds),
                isNull(plantMaterials.deletedAt),
              ),
            );

          if (validRows.length !== uniquePlantMaterialIds.size) {
            throw new Error("Recipe materials must belong to the same tenant and plant as the plant recipe.");
          }
        }

        await tx.delete(plantMixMaterials).where(eq(plantMixMaterials.plantMixId, plantMix.id));
        if (items.length === 0) return [];

        return tx
          .insert(plantMixMaterials)
          .values(
            items.map((item) => ({
              id: item.id,
              plantMixId: plantMix.id,
              plantMaterialId: item.plantMaterialId,
              quantityPerUnit: String(item.quantityPerUnit),
              quantityUom: item.quantityUom,
              sortOrder: item.sortOrder ?? 0,
              notes: item.notes ?? null,
            })),
          )
          .returning();
      });
      return rows.map(mapPlantMixMaterial);
    },
  };
}
