import { and, asc, eq, isNull } from "drizzle-orm";

import type {
  DemandTemplate,
  DemandTemplateCreateInput,
  DemandTemplateDay,
  DemandTemplateDayInput,
  DemandTemplateUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { demandTemplateDays, demandTemplates } from "../schema";

function mapTemplate(row: typeof demandTemplates.$inferSelect): DemandTemplate {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description,
    workerType: row.workerType as DemandTemplate["workerType"],
    effectiveStart: row.effectiveStart,
    effectiveEnd: row.effectiveEnd,
    isActive: row.isActive,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapDay(row: typeof demandTemplateDays.$inferSelect): DemandTemplateDay {
  return {
    id: row.id,
    demandTemplateId: row.demandTemplateId,
    dayOfWeek: row.dayOfWeek,
    plantId: row.plantId,
    workersNeeded: row.workersNeeded,
  };
}

export interface DemandTemplateWithDays extends DemandTemplate {
  days: DemandTemplateDay[];
}

export interface DemandTemplateRepository {
  getById(id: string, tenantId: string): Promise<DemandTemplateWithDays | null>;
  listByTenant(tenantId: string, activeOnly?: boolean): Promise<DemandTemplate[]>;
  create(
    id: string,
    tenantId: string,
    data: DemandTemplateCreateInput,
    dayIds: string[],
    userId?: string,
  ): Promise<DemandTemplateWithDays>;
  update(
    id: string,
    tenantId: string,
    data: DemandTemplateUpdateInput,
    dayIds?: string[],
  ): Promise<DemandTemplateWithDays | null>;
  softDelete(id: string, tenantId: string): Promise<boolean>;
}

export function createDemandTemplateRepository(clients: DatabaseClients): DemandTemplateRepository {
  return {
    async getById(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(demandTemplates)
        .where(and(eq(demandTemplates.id, id), eq(demandTemplates.tenantId, tenantId), isNull(demandTemplates.deletedAt)))
        .limit(1);
      if (!row) return null;

      const dayRows = await db
        .select()
        .from(demandTemplateDays)
        .where(eq(demandTemplateDays.demandTemplateId, id))
        .orderBy(asc(demandTemplateDays.dayOfWeek), asc(demandTemplateDays.plantId));

      return { ...mapTemplate(row), days: dayRows.map(mapDay) };
    },

    async listByTenant(tenantId, activeOnly = true) {
      const db = requireDatabase(clients);
      const conditions = [eq(demandTemplates.tenantId, tenantId), isNull(demandTemplates.deletedAt)];
      if (activeOnly) conditions.push(eq(demandTemplates.isActive, true));
      const rows = await db
        .select()
        .from(demandTemplates)
        .where(and(...conditions))
        .orderBy(asc(demandTemplates.name));
      return rows.map(mapTemplate);
    },

    async create(id, tenantId, data, dayIds, userId) {
      const db = requireDatabase(clients);

      const [row] = await db
        .insert(demandTemplates)
        .values({
          id,
          tenantId,
          name: data.name,
          description: data.description ?? null,
          workerType: data.workerType ?? "driver",
          effectiveStart: data.effectiveStart,
          effectiveEnd: data.effectiveEnd ?? null,
          isActive: data.isActive ?? true,
          createdByUserId: userId ?? null,
        })
        .returning();

      const dayRows = await db
        .insert(demandTemplateDays)
        .values(
          data.days.map((day: DemandTemplateDayInput, index: number) => ({
            id: dayIds[index],
            demandTemplateId: id,
            dayOfWeek: day.dayOfWeek,
            plantId: day.plantId,
            workersNeeded: day.workersNeeded,
          })),
        )
        .returning();

      return { ...mapTemplate(row), days: dayRows.map(mapDay) };
    },

    async update(id, tenantId, data, dayIds) {
      const db = requireDatabase(clients);
      const { days, ...templateData } = data;

      const [row] = await db
        .update(demandTemplates)
        .set({ ...templateData, updatedAt: new Date() })
        .where(and(eq(demandTemplates.id, id), eq(demandTemplates.tenantId, tenantId), isNull(demandTemplates.deletedAt)))
        .returning();
      if (!row) return null;

      if (days && dayIds) {
        await db.delete(demandTemplateDays).where(eq(demandTemplateDays.demandTemplateId, id));
        if (days.length > 0) {
          await db.insert(demandTemplateDays).values(
            days.map((day: DemandTemplateDayInput, index: number) => ({
              id: dayIds[index],
              demandTemplateId: id,
              dayOfWeek: day.dayOfWeek,
              plantId: day.plantId,
              workersNeeded: day.workersNeeded,
            })),
          );
        }
      }

      const dayRows = await db
        .select()
        .from(demandTemplateDays)
        .where(eq(demandTemplateDays.demandTemplateId, id))
        .orderBy(asc(demandTemplateDays.dayOfWeek), asc(demandTemplateDays.plantId));

      return { ...mapTemplate(row), days: dayRows.map(mapDay) };
    },

    async softDelete(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(demandTemplates)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(demandTemplates.id, id), eq(demandTemplates.tenantId, tenantId), isNull(demandTemplates.deletedAt)))
        .returning();
      if (row) {
        await db.delete(demandTemplateDays).where(eq(demandTemplateDays.demandTemplateId, id));
      }
      return !!row;
    },
  };
}
