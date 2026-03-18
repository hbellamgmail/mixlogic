import { and, asc, eq, isNull } from "drizzle-orm";

import type {
  ShiftTemplate,
  ShiftTemplateDay,
  ShiftTemplateDayInput,
  ShiftTemplateCreateInput,
  ShiftTemplateUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { shiftTemplateDays, shiftTemplates } from "../schema";

function mapTemplate(row: typeof shiftTemplates.$inferSelect): ShiftTemplate {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description,
    workerType: row.workerType,
    plantId: row.plantId,
    effectiveStart: row.effectiveStart,
    effectiveEnd: row.effectiveEnd,
    isActive: row.isActive,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapDay(row: typeof shiftTemplateDays.$inferSelect): ShiftTemplateDay {
  return {
    id: row.id,
    shiftTemplateId: row.shiftTemplateId,
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    deadheadPlantId: row.deadheadPlantId,
    assignedPlantId: row.assignedPlantId,
  };
}

export interface ShiftTemplateWithDays extends ShiftTemplate {
  days: ShiftTemplateDay[];
}

export interface ShiftTemplateRepository {
  getById(id: string, tenantId: string): Promise<ShiftTemplateWithDays | null>;
  listByTenant(tenantId: string, activeOnly?: boolean): Promise<ShiftTemplate[]>;
  create(id: string, tenantId: string, data: ShiftTemplateCreateInput, dayIds: string[], userId?: string): Promise<ShiftTemplateWithDays>;
  update(id: string, tenantId: string, data: ShiftTemplateUpdateInput, dayIds?: string[]): Promise<ShiftTemplateWithDays | null>;
  softDelete(id: string, tenantId: string): Promise<boolean>;
}

export function createShiftTemplateRepository(clients: DatabaseClients): ShiftTemplateRepository {
  return {
    async getById(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(shiftTemplates)
        .where(and(eq(shiftTemplates.id, id), eq(shiftTemplates.tenantId, tenantId), isNull(shiftTemplates.deletedAt)))
        .limit(1);
      if (!row) return null;

      const dayRows = await db
        .select()
        .from(shiftTemplateDays)
        .where(eq(shiftTemplateDays.shiftTemplateId, id))
        .orderBy(asc(shiftTemplateDays.dayOfWeek));

      return { ...mapTemplate(row), days: dayRows.map(mapDay) };
    },

    async listByTenant(tenantId, activeOnly = true) {
      const db = requireDatabase(clients);
      const conditions = [eq(shiftTemplates.tenantId, tenantId), isNull(shiftTemplates.deletedAt)];
      if (activeOnly) conditions.push(eq(shiftTemplates.isActive, true));
      const rows = await db
        .select()
        .from(shiftTemplates)
        .where(and(...conditions))
        .orderBy(asc(shiftTemplates.name));
      return rows.map(mapTemplate);
    },

    async create(id, tenantId, data, dayIds, userId) {
      const db = requireDatabase(clients);

      const [row] = await db
        .insert(shiftTemplates)
        .values({
          id,
          tenantId,
          name: data.name,
          description: data.description ?? null,
          workerType: data.workerType ?? "driver",
          plantId: data.plantId ?? null,
          effectiveStart: data.effectiveStart,
          effectiveEnd: data.effectiveEnd ?? null,
          isActive: data.isActive ?? true,
          createdByUserId: userId ?? null,
        })
        .returning();

      const dayValues = data.days.map((d: ShiftTemplateDayInput, i: number) => ({
        id: dayIds[i],
        shiftTemplateId: id,
        dayOfWeek: d.dayOfWeek,
        startTime: d.startTime,
        endTime: d.endTime ?? null,
        deadheadPlantId: d.deadheadPlantId ?? null,
        assignedPlantId: d.assignedPlantId ?? null,
      }));

      const dayRows = await db
        .insert(shiftTemplateDays)
        .values(dayValues)
        .returning();

      return { ...mapTemplate(row), days: dayRows.map(mapDay) };
    },

    async update(id, tenantId, data, dayIds) {
      const db = requireDatabase(clients);

      // Update template fields
      const { days, ...templateData } = data;
      const [row] = await db
        .update(shiftTemplates)
        .set({ ...templateData, updatedAt: new Date() })
        .where(and(eq(shiftTemplates.id, id), eq(shiftTemplates.tenantId, tenantId), isNull(shiftTemplates.deletedAt)))
        .returning();
      if (!row) return null;

      // Replace days if provided
      if (days && dayIds) {
        await db.delete(shiftTemplateDays).where(eq(shiftTemplateDays.shiftTemplateId, id));
        const dayValues = days.map((d: ShiftTemplateDayInput, i: number) => ({
          id: dayIds[i],
          shiftTemplateId: id,
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime ?? null,
          deadheadPlantId: d.deadheadPlantId ?? null,
          assignedPlantId: d.assignedPlantId ?? null,
        }));
        await db.insert(shiftTemplateDays).values(dayValues);
      }

      const dayRows = await db
        .select()
        .from(shiftTemplateDays)
        .where(eq(shiftTemplateDays.shiftTemplateId, id))
        .orderBy(asc(shiftTemplateDays.dayOfWeek));

      return { ...mapTemplate(row), days: dayRows.map(mapDay) };
    },

    async softDelete(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(shiftTemplates)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(shiftTemplates.id, id), eq(shiftTemplates.tenantId, tenantId), isNull(shiftTemplates.deletedAt)))
        .returning();
      if (row) {
        await db.delete(shiftTemplateDays).where(eq(shiftTemplateDays.shiftTemplateId, id));
      }
      return !!row;
    },
  };
}
