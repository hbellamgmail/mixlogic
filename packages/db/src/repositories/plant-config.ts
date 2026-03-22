import { and, asc, eq, gt, isNull } from "drizzle-orm";

import type { Plant, PlantCreateInput, PlantUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { plants } from "../schema";
import { mapPlant, type ListOptions } from "./mappers";
import { retireUnifiedPricesByScope } from "./price-sync";

export interface PlantConfigRepository {
  getById(plantId: string, tenantId: string): Promise<Plant | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Plant[]>;
  listByArea(areaId: string): Promise<Plant[]>;
  create(id: string, tenantId: string, data: PlantCreateInput): Promise<Plant>;
  update(plantId: string, tenantId: string, data: PlantUpdateInput): Promise<Plant | null>;
  softDelete(plantId: string, tenantId: string): Promise<boolean>;
}

export function createPlantConfigRepository(clients: DatabaseClients): PlantConfigRepository {
  return {
    async getById(plantId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(plants)
        .where(and(eq(plants.id, plantId), eq(plants.tenantId, tenantId), isNull(plants.deletedAt)))
        .limit(1);
      return row ? mapPlant(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(plants.tenantId, tenantId), isNull(plants.deletedAt)];
      if (options?.cursor) conditions.push(gt(plants.id, options.cursor));
      let query = db
        .select()
        .from(plants)
        .where(and(...conditions))
        .orderBy(asc(plants.areaId), asc(plants.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapPlant);
    },

    async listByArea(areaId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plants)
        .where(and(eq(plants.areaId, areaId), isNull(plants.deletedAt)))
        .orderBy(asc(plants.name));
      return rows.map(mapPlant);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(plants)
        .values({
          id,
          tenantId,
          name: data.name,
          externalId: data.externalId ?? null,
          areaId: data.areaId,
          status: data.status,
          lat: data.lat,
          lng: data.lng,
          address: data.address ?? null,
          phone: data.phone ?? null,
          operatingHoursStart: data.operatingHoursStart ?? null,
          operatingHoursEnd: data.operatingHoursEnd ?? null,
          batchLaneCount: data.batchLaneCount ?? 1,
          maxDailyCapacityYd: data.maxDailyCapacityYd ?? null,
          timezone: data.timezone ?? null,
          plantManagerUserId: data.plantManagerUserId ?? null,
          batchPanelIp: data.batchPanelIp ?? null,
          batchPanelPort: data.batchPanelPort ?? null,
          batchPanelProtocol: data.batchPanelProtocol ?? null,
          batchPanelVendor: data.batchPanelVendor ?? null,
          batchPanelEnabled: data.batchPanelEnabled ?? false,
          // Operational fields default to zero for new config entries
          cementSiloPct: 0,
          aggBinLevels: {},
          batchQueueCount: 0,
          avgBatchCycleMin: 0,
          trucksOnYard: 0,
          lastUpdate: new Date(),
        })
        .returning();
      return mapPlant(row);
    },

    async update(plantId, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(plants)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(plants.id, plantId), eq(plants.tenantId, tenantId), isNull(plants.deletedAt)))
        .returning();
      return row ? mapPlant(row) : null;
    },

    async softDelete(plantId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(plants)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(plants.id, plantId), eq(plants.tenantId, tenantId), isNull(plants.deletedAt)))
        .returning();
      if (row) {
        try {
          await retireUnifiedPricesByScope(db, tenantId, "plant", plantId);
        } catch (err) {
          console.warn("Price cleanup failed for plant delete:", err);
        }
      }
      return !!row;
    },
  };
}
