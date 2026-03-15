import { and, asc, eq, gt, isNull } from "drizzle-orm";

import type {
  Material,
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
    unitOfMeasure: row.unitOfMeasure,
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
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/* ------------------------------------------------------------------ */
/*  Material Repository                                                */
/* ------------------------------------------------------------------ */

export interface MaterialConfigRepository {
  getById(materialId: string, tenantId: string): Promise<Material | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Material[]>;
  create(id: string, tenantId: string, data: MaterialCreateInput): Promise<Material>;
  update(materialId: string, tenantId: string, data: MaterialUpdateInput): Promise<Material | null>;
  softDelete(materialId: string, tenantId: string): Promise<boolean>;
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

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(materials)
        .values({
          id,
          tenantId,
          externalId: data.externalId,
          code: data.code,
          name: data.name,
          materialType: data.materialType,
          unitOfMeasure: data.unitOfMeasure,
          status: data.status ?? "active",
          sortOrder: data.sortOrder ?? 0,
        })
        .returning();
      return mapMaterial(row);
    },

    async update(materialId, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(materials)
        .set({ ...data, updatedAt: new Date() })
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
  create(id: string, tenantId: string, data: PlantMaterialCreateInput): Promise<PlantMaterial>;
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
        .where(and(eq(plantMaterials.id, plantMaterialId), eq(plantMaterials.tenantId, tenantId)))
        .limit(1);
      return row ? mapPlantMaterial(row) : null;
    },

    async listByPlant(plantId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantMaterials)
        .where(and(eq(plantMaterials.plantId, plantId), eq(plantMaterials.tenantId, tenantId)));
      return rows.map(mapPlantMaterial);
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
        })
        .returning();
      return mapPlantMaterial(row);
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
      const [row] = await db
        .update(plantMaterials)
        .set(setData)
        .where(and(eq(plantMaterials.id, plantMaterialId), eq(plantMaterials.tenantId, tenantId)))
        .returning();
      return row ? mapPlantMaterial(row) : null;
    },

    async delete(plantMaterialId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .delete(plantMaterials)
        .where(and(eq(plantMaterials.id, plantMaterialId), eq(plantMaterials.tenantId, tenantId)))
        .returning();
      return !!row;
    },
  };
}
