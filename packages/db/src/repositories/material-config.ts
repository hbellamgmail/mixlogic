import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type {
  Material,
  MaterialCatalogPage,
  MaterialCatalogQueryInput,
  MaterialCreateInput,
  MaterialUpdateInput,
  PlantMaterial,
  PlantMaterialCreateInput,
  PlantMaterialUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { materials, plantMaterials } from "../schema";
import type { ListOptions } from "./mappers";

/* ------------------------------------------------------------------ */
/*  Mappers                                                            */
/* ------------------------------------------------------------------ */

function mapMaterial(row: typeof materials.$inferSelect): Material {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    code: row.code,
    name: row.name,
    materialType: row.materialType as Material["materialType"],
    subType: row.subType,
    batchUom: row.batchUom,
    inventoryUom: row.inventoryUom,
    dosageUom: row.dosageUom,
    purchaseUom: row.purchaseUom,
    batchToInventoryFactor: row.batchToInventoryFactor ? Number(row.batchToInventoryFactor) : null,
    properties: row.properties as Material["properties"],
    status: row.status as Material["status"],
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapPlantMaterial(row: typeof plantMaterials.$inferSelect): PlantMaterial {
  return {
    id: row.id,
    tenantId: row.tenantId,
    plantId: row.plantId,
    materialId: row.materialId,
    supplier: row.supplier,
    source: row.source,
    costPerUnit: Number(row.costPerUnit),
    storageLocation: row.storageLocation,
    capacity: row.capacity ? Number(row.capacity) : null,
    currentLevel: row.currentLevel ? Number(row.currentLevel) : null,
    reorderPoint: row.reorderPoint ? Number(row.reorderPoint) : null,
    specificGravity: row.specificGravity ? Number(row.specificGravity) : null,
    absorptionPct: row.absorptionPct ? Number(row.absorptionPct) : null,
    currentMoisturePct: row.currentMoisturePct ? Number(row.currentMoisturePct) : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

/* ------------------------------------------------------------------ */
/*  Material Repository                                                */
/* ------------------------------------------------------------------ */

/** Extends the user-facing schema with server-computed fields. */
type MaterialCreateData = MaterialCreateInput & { batchToInventoryFactor?: number | null };
type MaterialUpdateData = MaterialUpdateInput & { batchToInventoryFactor?: number | null };

export interface MaterialConfigRepository {
  getById(materialId: string, tenantId: string): Promise<Material | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Material[]>;
  listCatalogPage(tenantId: string, input: MaterialCatalogQueryInput): Promise<MaterialCatalogPage>;
  create(id: string, tenantId: string, data: MaterialCreateData): Promise<Material>;
  update(materialId: string, tenantId: string, data: MaterialUpdateData): Promise<Material | null>;
  softDelete(materialId: string, tenantId: string): Promise<boolean>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function createMaterialConfigRepository(clients: DatabaseClients): MaterialConfigRepository {
  return {
    async getById(materialId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(materials)
        .where(and(eq(materials.id, materialId), eq(materials.tenantId, tenantId), isNull(materials.deletedAt)))
        .limit(1);
      return row ? mapMaterial(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(materials.tenantId, tenantId), isNull(materials.deletedAt)];
      if (options?.cursor) conditions.push(gt(materials.id, options.cursor));
      let query = db
        .select()
        .from(materials)
        .where(and(...conditions))
        .orderBy(asc(materials.sortOrder), asc(materials.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapMaterial);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      // Build conditions
      const conditions = [eq(materials.tenantId, tenantId), isNull(materials.deletedAt)];
      if (input.materialTypes?.length) {
        conditions.push(inArray(materials.materialType, input.materialTypes));
      }
      if (input.statuses?.length) {
        conditions.push(inArray(materials.status, input.statuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${materials.code}) like ${pattern} escape '\\'`,
            sql`lower(${materials.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${materials.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      // Count total
      const [countRow] = await db
        .select({ value: count() })
        .from(materials)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      // Fetch page
      const rows = await db
        .select()
        .from(materials)
        .where(and(...conditions))
        .orderBy(asc(materials.sortOrder), asc(materials.name), asc(materials.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapMaterial),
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
        .insert(materials)
        .values({
          id,
          tenantId,
          externalId: data.externalId ?? null,
          code: data.code,
          name: data.name,
          materialType: data.materialType,
          subType: data.subType ?? null,
          batchUom: data.batchUom,
          inventoryUom: data.inventoryUom,
          dosageUom: data.dosageUom,
          purchaseUom: data.purchaseUom,
          batchToInventoryFactor: data.batchToInventoryFactor != null ? String(data.batchToInventoryFactor) : null,
          properties: data.properties ?? null,
          status: data.status ?? "active",
          sortOrder: data.sortOrder ?? 0,
        })
        .returning();
      return mapMaterial(row);
    },

    async update(materialId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.code !== undefined) setData.code = data.code;
      if (data.name !== undefined) setData.name = data.name;
      if (data.materialType !== undefined) setData.materialType = data.materialType;
      if (data.subType !== undefined) setData.subType = data.subType ?? null;
      if (data.batchUom !== undefined) setData.batchUom = data.batchUom;
      if (data.inventoryUom !== undefined) setData.inventoryUom = data.inventoryUom;
      if (data.dosageUom !== undefined) setData.dosageUom = data.dosageUom;
      if (data.purchaseUom !== undefined) setData.purchaseUom = data.purchaseUom;
      if (data.batchToInventoryFactor !== undefined) setData.batchToInventoryFactor = data.batchToInventoryFactor != null ? String(data.batchToInventoryFactor) : null;
      if (data.properties !== undefined) setData.properties = data.properties ?? null;
      if (data.status !== undefined) setData.status = data.status;
      if (data.sortOrder !== undefined) setData.sortOrder = data.sortOrder;
      const [row] = await db
        .update(materials)
        .set(setData)
        .where(and(eq(materials.id, materialId), eq(materials.tenantId, tenantId), isNull(materials.deletedAt)))
        .returning();
      return row ? mapMaterial(row) : null;
    },

    async softDelete(materialId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(materials)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(materials.id, materialId), eq(materials.tenantId, tenantId), isNull(materials.deletedAt)))
        .returning();
      return !!row;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Plant Material Repository                                          */
/* ------------------------------------------------------------------ */

export interface PlantMaterialRepository {
  getById(plantMaterialId: string, tenantId: string): Promise<PlantMaterial | null>;
  listByPlant(plantId: string, tenantId: string): Promise<PlantMaterial[]>;
  listByMaterial(materialId: string, tenantId: string): Promise<PlantMaterial[]>;
  /** Returns map of materialId → plant assignment count for the tenant. */
  countByTenant(tenantId: string): Promise<Record<string, number>>;
  create(id: string, tenantId: string, data: PlantMaterialCreateInput): Promise<PlantMaterial>;
  /** Bulk-create plant material assignments. Returns array of created records. */
  bulkCreate(entries: { id: string; tenantId: string; data: PlantMaterialCreateInput }[]): Promise<PlantMaterial[]>;
  update(plantMaterialId: string, tenantId: string, data: PlantMaterialUpdateInput): Promise<PlantMaterial | null>;
  delete(plantMaterialId: string, tenantId: string): Promise<boolean>;
}

export function createPlantMaterialRepository(clients: DatabaseClients): PlantMaterialRepository {
  return {
    async getById(plantMaterialId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(plantMaterials)
        .where(and(eq(plantMaterials.id, plantMaterialId), eq(plantMaterials.tenantId, tenantId), isNull(plantMaterials.deletedAt)))
        .limit(1);
      return row ? mapPlantMaterial(row) : null;
    },

    async listByPlant(plantId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantMaterials)
        .where(and(eq(plantMaterials.plantId, plantId), eq(plantMaterials.tenantId, tenantId), isNull(plantMaterials.deletedAt)));
      return rows.map(mapPlantMaterial);
    },

    async listByMaterial(materialId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantMaterials)
        .where(and(eq(plantMaterials.materialId, materialId), eq(plantMaterials.tenantId, tenantId), isNull(plantMaterials.deletedAt)));
      return rows.map(mapPlantMaterial);
    },

    async countByTenant(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select({
          materialId: plantMaterials.materialId,
          cnt: count(),
        })
        .from(plantMaterials)
        .where(and(eq(plantMaterials.tenantId, tenantId), isNull(plantMaterials.deletedAt)))
        .groupBy(plantMaterials.materialId);
      const result: Record<string, number> = {};
      for (const row of rows) {
        result[row.materialId] = Number(row.cnt);
      }
      return result;
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(plantMaterials)
        .values({
          id,
          tenantId,
          plantId: data.plantId,
          materialId: data.materialId,
          supplier: data.supplier ?? null,
          source: data.source ?? null,
          costPerUnit: String(data.costPerUnit),
          storageLocation: data.storageLocation ?? null,
          capacity: data.capacity != null ? String(data.capacity) : null,
          currentLevel: data.currentLevel != null ? String(data.currentLevel) : null,
          reorderPoint: data.reorderPoint != null ? String(data.reorderPoint) : null,
          specificGravity: data.specificGravity != null ? String(data.specificGravity) : null,
          absorptionPct: data.absorptionPct != null ? String(data.absorptionPct) : null,
          currentMoisturePct: data.currentMoisturePct != null ? String(data.currentMoisturePct) : null,
        })
        .returning();
      return mapPlantMaterial(row);
    },

    async bulkCreate(entries) {
      if (entries.length === 0) return [];
      const db = requireDatabase(clients);
      const rows = await db
        .insert(plantMaterials)
        .values(
          entries.map((e) => ({
            id: e.id,
            tenantId: e.tenantId,
            plantId: e.data.plantId,
            materialId: e.data.materialId,
            supplier: e.data.supplier ?? null,
            source: e.data.source ?? null,
            costPerUnit: String(e.data.costPerUnit),
            storageLocation: e.data.storageLocation ?? null,
            capacity: e.data.capacity != null ? String(e.data.capacity) : null,
            currentLevel: e.data.currentLevel != null ? String(e.data.currentLevel) : null,
            reorderPoint: e.data.reorderPoint != null ? String(e.data.reorderPoint) : null,
            specificGravity: e.data.specificGravity != null ? String(e.data.specificGravity) : null,
            absorptionPct: e.data.absorptionPct != null ? String(e.data.absorptionPct) : null,
            currentMoisturePct: e.data.currentMoisturePct != null ? String(e.data.currentMoisturePct) : null,
          })),
        )
        .returning();
      return rows.map(mapPlantMaterial);
    },

    async update(plantMaterialId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.plantId !== undefined) setData.plantId = data.plantId;
      if (data.materialId !== undefined) setData.materialId = data.materialId;
      if (data.supplier !== undefined) setData.supplier = data.supplier ?? null;
      if (data.source !== undefined) setData.source = data.source ?? null;
      if (data.costPerUnit !== undefined) setData.costPerUnit = String(data.costPerUnit);
      if (data.storageLocation !== undefined) setData.storageLocation = data.storageLocation ?? null;
      if (data.capacity !== undefined) setData.capacity = data.capacity != null ? String(data.capacity) : null;
      if (data.currentLevel !== undefined) setData.currentLevel = data.currentLevel != null ? String(data.currentLevel) : null;
      if (data.reorderPoint !== undefined) setData.reorderPoint = data.reorderPoint != null ? String(data.reorderPoint) : null;
      if (data.specificGravity !== undefined) setData.specificGravity = data.specificGravity != null ? String(data.specificGravity) : null;
      if (data.absorptionPct !== undefined) setData.absorptionPct = data.absorptionPct != null ? String(data.absorptionPct) : null;
      if (data.currentMoisturePct !== undefined) setData.currentMoisturePct = data.currentMoisturePct != null ? String(data.currentMoisturePct) : null;
      const [row] = await db
        .update(plantMaterials)
        .set(setData)
        .where(and(eq(plantMaterials.id, plantMaterialId), eq(plantMaterials.tenantId, tenantId), isNull(plantMaterials.deletedAt)))
        .returning();
      return row ? mapPlantMaterial(row) : null;
    },

    async delete(plantMaterialId, tenantId) {
      const db = requireDatabase(clients);
      // Soft-delete: never hard-delete a plant-material assignment.
      const [row] = await db
        .update(plantMaterials)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(plantMaterials.id, plantMaterialId), eq(plantMaterials.tenantId, tenantId), isNull(plantMaterials.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
