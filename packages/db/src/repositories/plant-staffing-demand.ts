import { and, asc, between, eq, sql } from "drizzle-orm";

import type { PlantStaffingDemand, PlantStaffingDemandUpsertInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { plantStaffingDemands } from "../schema";

function mapDemand(row: typeof plantStaffingDemands.$inferSelect): PlantStaffingDemand {
  return {
    id: row.id,
    tenantId: row.tenantId,
    plantId: row.plantId,
    date: row.date,
    workerType: row.workerType as PlantStaffingDemand["workerType"],
    workersNeeded: row.workersNeeded,
    source: row.source as PlantStaffingDemand["source"],
    notes: row.notes,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface PlantStaffingDemandRepository {
  listByDate(tenantId: string, date: string): Promise<PlantStaffingDemand[]>;
  listByDateRange(tenantId: string, startDate: string, endDate: string): Promise<PlantStaffingDemand[]>;
  listByPlant(tenantId: string, plantId: string, startDate: string, endDate: string): Promise<PlantStaffingDemand[]>;
  upsert(id: string, tenantId: string, data: PlantStaffingDemandUpsertInput, userId?: string): Promise<PlantStaffingDemand>;
}

export function createPlantStaffingDemandRepository(clients: DatabaseClients): PlantStaffingDemandRepository {
  return {
    async listByDate(tenantId, date) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantStaffingDemands)
        .where(and(eq(plantStaffingDemands.tenantId, tenantId), eq(plantStaffingDemands.date, date)))
        .orderBy(asc(plantStaffingDemands.plantId));
      return rows.map(mapDemand);
    },

    async listByDateRange(tenantId, startDate, endDate) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantStaffingDemands)
        .where(and(
          eq(plantStaffingDemands.tenantId, tenantId),
          between(plantStaffingDemands.date, startDate, endDate),
        ))
        .orderBy(asc(plantStaffingDemands.date), asc(plantStaffingDemands.plantId));
      return rows.map(mapDemand);
    },

    async listByPlant(tenantId, plantId, startDate, endDate) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(plantStaffingDemands)
        .where(and(
          eq(plantStaffingDemands.tenantId, tenantId),
          eq(plantStaffingDemands.plantId, plantId),
          between(plantStaffingDemands.date, startDate, endDate),
        ))
        .orderBy(asc(plantStaffingDemands.date));
      return rows.map(mapDemand);
    },

    async upsert(id, tenantId, data, userId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(plantStaffingDemands)
        .values({
          id,
          tenantId,
          plantId: data.plantId,
          date: data.date,
          workerType: data.workerType ?? "driver",
          workersNeeded: data.workersNeeded,
          source: data.source ?? "manual",
          notes: data.notes ?? null,
          createdByUserId: userId ?? null,
        })
        .onConflictDoUpdate({
          target: [plantStaffingDemands.tenantId, plantStaffingDemands.plantId, plantStaffingDemands.date, plantStaffingDemands.workerType],
          set: {
            workersNeeded: sql`EXCLUDED.workers_needed`,
            source: sql`EXCLUDED.source`,
            notes: sql`EXCLUDED.notes`,
            updatedAt: new Date(),
          },
        })
        .returning();
      return mapDemand(row);
    },
  };
}
