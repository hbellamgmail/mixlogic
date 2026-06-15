import { and, asc, count, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";

import type { Plant, PlantCatalogPage, PlantCatalogQueryInput, PlantCreateInput, PlantUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { plants } from "../schema";
import { mapPlant, type ListOptions } from "./mappers";
import { retireUnifiedPricesByScope } from "./price-sync";
import { createLogger } from "@dcop/shared";

const logger = createLogger("plant-config");

export interface PlantConfigRepository {
  getById(plantId: string, tenantId: string): Promise<Plant | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Plant[]>;
  listCatalogPage(tenantId: string, input: PlantCatalogQueryInput): Promise<PlantCatalogPage>;
  listByArea(areaId: string): Promise<Plant[]>;
  create(id: string, tenantId: string, data: PlantCreateInput): Promise<Plant>;
  update(plantId: string, tenantId: string, data: PlantUpdateInput): Promise<Plant | null>;
  softDelete(plantId: string, tenantId: string): Promise<boolean>;
}

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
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

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;

      const conditions = [eq(plants.tenantId, tenantId), isNull(plants.deletedAt)];
      if (input.statuses?.length) {
        conditions.push(inArray(plants.status, input.statuses));
      }
      if (input.search) {
        const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
        conditions.push(
          or(
            sql`lower(${plants.name}) like ${pattern} escape '\\'`,
            sql`lower(coalesce(${plants.externalId}, '')) like ${pattern} escape '\\'`,
          )!,
        );
      }

      const [countRow] = await db
        .select({ value: count() })
        .from(plants)
        .where(and(...conditions));
      const totalItems = Number(countRow?.value ?? 0);
      const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;

      const rows = await db
        .select()
        .from(plants)
        .where(and(...conditions))
        .orderBy(asc(plants.name), asc(plants.id))
        .limit(pageSize)
        .offset(offset);

      return {
        items: rows.map(mapPlant),
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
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
          logger.warn("Price cleanup failed for plant delete:", err);
        }
      }
      return !!row;
    },
  };
}
