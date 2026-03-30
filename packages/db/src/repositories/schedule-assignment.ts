import { and, asc, between, eq, inArray, isNull, sql } from "drizzle-orm";

import type {
  ScheduleAssignment,
  ScheduleAssignmentCreateInput,
  ScheduleAssignmentUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { scheduleAssignments } from "../schema";

function mapAssignment(row: typeof scheduleAssignments.$inferSelect): ScheduleAssignment {
  return {
    id: row.id,
    tenantId: row.tenantId,
    workerId: row.workerId,
    date: row.date,
    isOff: row.isOff,
    offReason: row.offReason as ScheduleAssignment["offReason"],
    startTime: row.startTime,
    endTime: row.endTime,
    deadheadPlantId: row.deadheadPlantId,
    assignedPlantId: row.assignedPlantId,
    reportPlantId: row.reportPlantId,
    truckId: row.truckId,
    status: row.status as ScheduleAssignment["status"],
    source: row.source as ScheduleAssignment["source"],
    shiftTemplateId: row.shiftTemplateId,
    notes: row.notes,
    createdByUserId: row.createdByUserId,
    confirmedAt: row.confirmedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface ScheduleAssignmentRepository {
  getById(id: string, tenantId: string): Promise<ScheduleAssignment | null>;
  listByDate(tenantId: string, date: string): Promise<ScheduleAssignment[]>;
  listByDateRange(tenantId: string, startDate: string, endDate: string): Promise<ScheduleAssignment[]>;
  listByWorker(tenantId: string, workerId: string, startDate: string, endDate: string): Promise<ScheduleAssignment[]>;
  create(id: string, tenantId: string, data: ScheduleAssignmentCreateInput, userId?: string): Promise<ScheduleAssignment>;
  bulkCreate(assignments: Array<{ id: string; tenantId: string; data: ScheduleAssignmentCreateInput; userId?: string }>): Promise<ScheduleAssignment[]>;
  update(id: string, tenantId: string, data: ScheduleAssignmentUpdateInput): Promise<ScheduleAssignment | null>;
  softDelete(id: string, tenantId: string): Promise<boolean>;
  softDeleteMany(tenantId: string, ids: string[]): Promise<number>;
}

export function createScheduleAssignmentRepository(clients: DatabaseClients): ScheduleAssignmentRepository {
  return {
    async getById(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(scheduleAssignments)
        .where(and(eq(scheduleAssignments.id, id), eq(scheduleAssignments.tenantId, tenantId), isNull(scheduleAssignments.deletedAt)))
        .limit(1);
      return row ? mapAssignment(row) : null;
    },

    async listByDate(tenantId, date) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(scheduleAssignments)
        .where(and(eq(scheduleAssignments.tenantId, tenantId), eq(scheduleAssignments.date, date), isNull(scheduleAssignments.deletedAt)))
        .orderBy(asc(scheduleAssignments.startTime), asc(scheduleAssignments.workerId));
      return rows.map(mapAssignment);
    },

    async listByDateRange(tenantId, startDate, endDate) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(scheduleAssignments)
        .where(and(
          eq(scheduleAssignments.tenantId, tenantId),
          between(scheduleAssignments.date, startDate, endDate),
          isNull(scheduleAssignments.deletedAt),
        ))
        .orderBy(asc(scheduleAssignments.date), asc(scheduleAssignments.startTime));
      return rows.map(mapAssignment);
    },

    async listByWorker(tenantId, workerId, startDate, endDate) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(scheduleAssignments)
        .where(and(
          eq(scheduleAssignments.tenantId, tenantId),
          eq(scheduleAssignments.workerId, workerId),
          between(scheduleAssignments.date, startDate, endDate),
          isNull(scheduleAssignments.deletedAt),
        ))
        .orderBy(asc(scheduleAssignments.date));
      return rows.map(mapAssignment);
    },

    async create(id, tenantId, data, userId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(scheduleAssignments)
        .values({
          id,
          tenantId,
          workerId: data.workerId,
          date: data.date,
          isOff: data.isOff ?? false,
          offReason: data.offReason ?? null,
          startTime: data.startTime ?? null,
          endTime: data.endTime ?? null,
          deadheadPlantId: data.deadheadPlantId ?? null,
          assignedPlantId: data.assignedPlantId ?? null,
          reportPlantId: data.reportPlantId ?? null,
          truckId: data.truckId ?? null,
          status: data.status ?? "scheduled",
          source: data.source ?? "manual",
          shiftTemplateId: data.shiftTemplateId ?? null,
          notes: data.notes ?? null,
          createdByUserId: userId ?? null,
        })
        .returning();
      return mapAssignment(row);
    },

    async bulkCreate(assignments) {
      const db = requireDatabase(clients);
      if (assignments.length === 0) return [];
      const values = assignments.map((a) => ({
        id: a.id,
        tenantId: a.tenantId,
        workerId: a.data.workerId,
        date: a.data.date,
        isOff: a.data.isOff ?? false,
        offReason: a.data.offReason ?? null,
        startTime: a.data.startTime ?? null,
        endTime: a.data.endTime ?? null,
        deadheadPlantId: a.data.deadheadPlantId ?? null,
        assignedPlantId: a.data.assignedPlantId ?? null,
        reportPlantId: a.data.reportPlantId ?? null,
        truckId: a.data.truckId ?? null,
        status: a.data.status ?? "scheduled",
        source: a.data.source ?? "manual",
        shiftTemplateId: a.data.shiftTemplateId ?? null,
        notes: a.data.notes ?? null,
        createdByUserId: a.userId ?? null,
      }));
      const rows = await db
        .insert(scheduleAssignments)
        .values(values)
        .onConflictDoUpdate({
          target: [scheduleAssignments.tenantId, scheduleAssignments.workerId, scheduleAssignments.date],
          set: {
            isOff: sql`EXCLUDED.is_off`,
            offReason: sql`EXCLUDED.off_reason`,
            startTime: sql`EXCLUDED.start_time`,
            endTime: sql`EXCLUDED.end_time`,
            deadheadPlantId: sql`EXCLUDED.deadhead_plant_id`,
            assignedPlantId: sql`EXCLUDED.assigned_plant_id`,
            reportPlantId: sql`EXCLUDED.report_plant_id`,
            truckId: sql`EXCLUDED.truck_id`,
            status: sql`EXCLUDED.status`,
            source: sql`EXCLUDED.source`,
            shiftTemplateId: sql`EXCLUDED.shift_template_id`,
            notes: sql`EXCLUDED.notes`,
            updatedAt: new Date(),
          },
        })
        .returning();
      return rows.map(mapAssignment);
    },

    async update(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(scheduleAssignments)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(scheduleAssignments.id, id), eq(scheduleAssignments.tenantId, tenantId), isNull(scheduleAssignments.deletedAt)))
        .returning();
      return row ? mapAssignment(row) : null;
    },

    async softDelete(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(scheduleAssignments)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(scheduleAssignments.id, id), eq(scheduleAssignments.tenantId, tenantId), isNull(scheduleAssignments.deletedAt)))
        .returning();
      return !!row;
    },

    async softDeleteMany(tenantId, ids) {
      if (ids.length === 0) return 0;
      const db = requireDatabase(clients);
      const rows = await db
        .update(scheduleAssignments)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(
          eq(scheduleAssignments.tenantId, tenantId),
          inArray(scheduleAssignments.id, ids),
          isNull(scheduleAssignments.deletedAt),
        ))
        .returning({ id: scheduleAssignments.id });
      return rows.length;
    },
  };
}
