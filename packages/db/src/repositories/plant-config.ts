import { and, asc, eq, isNull } from "drizzle-orm";

import type { Plant, PlantCreateInput, PlantUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { plants } from "../schema";

function mapPlant(row: typeof plants.$inferSelect): Plant {
  return {
    id: row.id,
    tenantId: row.tenantId,
    externalId: row.externalId,
    name: row.name,
    lat: row.lat,
    lng: row.lng,
    status: row.status as Plant["status"],
    cementSiloPct: row.cementSiloPct,
    aggBinLevels: row.aggBinLevels,
    batchQueueCount: row.batchQueueCount,
    currentBatchTicketId: row.currentBatchTicketId,
    avgBatchCycleMin: row.avgBatchCycleMin,
    trucksOnYard: row.trucksOnYard,
    lastUpdate: row.lastUpdate,
    areaId: row.areaId,
    address: row.address,
    phone: row.phone,
    operatingHoursStart: row.operatingHoursStart,
    operatingHoursEnd: row.operatingHoursEnd,
    batchLaneCount: row.batchLaneCount,
    maxDailyCapacityYd: row.maxDailyCapacityYd,
    timezone: row.timezone,
    plantManagerUserId: row.plantManagerUserId,
    batchPanelIp: row.batchPanelIp,
    batchPanelPort: row.batchPanelPort,
    batchPanelProtocol: row.batchPanelProtocol as Plant["batchPanelProtocol"],
    batchPanelVendor: row.batchPanelVendor,
    batchPanelEnabled: row.batchPanelEnabled,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface PlantConfigRepository {
  getById(plantId: string): Promise<Plant | null>;
  listByTenant(tenantId: string): Promise<Plant[]>;
  listByArea(areaId: string): Promise<Plant[]>;
  create(id: string, tenantId: string, data: PlantCreateInput): Promise<Plant>;
  update(plantId: string, data: PlantUpdateInput): Promise<Plant | null>;
  softDelete(plantId: string): Promise<boolean>;
}

export function createPlantConfigRepository(clients: DatabaseClients): PlantConfigRepository {
  return {
    async getById(plantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(plants)
        .where(and(eq(plants.id, plantId), isNull(plants.deletedAt)))
        .limit(1);
      return row ? mapPlant(row) : null;
    },

    async listByTenant(tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plants)
        .where(and(eq(plants.tenantId, tenantId), isNull(plants.deletedAt)))
        .orderBy(asc(plants.areaId), asc(plants.name));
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
          externalId: data.externalId,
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

    async update(plantId, data) {
      const db = requireDatabase(clients);
      // Only include config fields in the update, skip operational fields
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.name !== undefined) updateData.name = data.name;
      if (data.externalId !== undefined) updateData.externalId = data.externalId;
      if (data.areaId !== undefined) updateData.areaId = data.areaId;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.lat !== undefined) updateData.lat = data.lat;
      if (data.lng !== undefined) updateData.lng = data.lng;
      if (data.address !== undefined) updateData.address = data.address;
      if (data.phone !== undefined) updateData.phone = data.phone;
      if (data.operatingHoursStart !== undefined) updateData.operatingHoursStart = data.operatingHoursStart;
      if (data.operatingHoursEnd !== undefined) updateData.operatingHoursEnd = data.operatingHoursEnd;
      if (data.batchLaneCount !== undefined) updateData.batchLaneCount = data.batchLaneCount;
      if (data.maxDailyCapacityYd !== undefined) updateData.maxDailyCapacityYd = data.maxDailyCapacityYd;
      if (data.timezone !== undefined) updateData.timezone = data.timezone;
      if (data.plantManagerUserId !== undefined) updateData.plantManagerUserId = data.plantManagerUserId;
      if (data.batchPanelIp !== undefined) updateData.batchPanelIp = data.batchPanelIp;
      if (data.batchPanelPort !== undefined) updateData.batchPanelPort = data.batchPanelPort;
      if (data.batchPanelProtocol !== undefined) updateData.batchPanelProtocol = data.batchPanelProtocol;
      if (data.batchPanelVendor !== undefined) updateData.batchPanelVendor = data.batchPanelVendor;
      if (data.batchPanelEnabled !== undefined) updateData.batchPanelEnabled = data.batchPanelEnabled;

      const [row] = await db
        .update(plants)
        .set(updateData)
        .where(and(eq(plants.id, plantId), isNull(plants.deletedAt)))
        .returning();
      return row ? mapPlant(row) : null;
    },

    async softDelete(plantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(plants)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(plants.id, plantId), isNull(plants.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
