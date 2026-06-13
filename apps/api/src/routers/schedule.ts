import {
  demandTemplateCreateSchema,
  demandTemplateUpdateSchema,
  scheduleAssignmentCreateSchema,
  scheduleAssignmentUpdateSchema,
  shiftTemplateCreateSchema,
  shiftTemplateUpdateSchema,
  plantStaffingDemandUpsertSchema,
  offReasonSchema,
} from "@dcop/types";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

const dateInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const dateRangeInput = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

type AssignmentRefs = {
  workerId?: string;
  assignedPlantId?: string | null;
  reportPlantId?: string | null;
  deadheadPlantId?: string | null;
  truckId?: string | null;
};

/**
 * Validate that every FK on a schedule assignment resolves within the tenant,
 * so the upsert / bulk / update paths can never insert orphaned assignments.
 * Fetches each tenant id-set at most once, so bulk upserts stay O(1) queries.
 */
async function assertAssignmentRefs(
  repositories: Context["repositories"],
  tenantId: string,
  items: AssignmentRefs[],
): Promise<void> {
  const workers = items.some((i) => i.workerId !== undefined)
    ? await repositories.worker.listByTenant(tenantId)
    : [];
  const plants = items.some((i) => i.assignedPlantId != null || i.reportPlantId != null || i.deadheadPlantId != null)
    ? await repositories.plant.listByTenant(tenantId)
    : [];
  const trucks = items.some((i) => i.truckId != null)
    ? await repositories.truck.listByTenant(tenantId)
    : [];
  const workerIds = new Set(workers.map((w) => w.id));
  const plantIds = new Set(plants.map((p) => p.id));
  const truckIds = new Set(trucks.map((t) => t.id));

  for (const item of items) {
    if (item.workerId !== undefined && !workerIds.has(item.workerId)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Worker ${item.workerId} not found.` });
    }
    for (const field of ["assignedPlantId", "reportPlantId", "deadheadPlantId"] as const) {
      const id = item[field];
      if (id != null && !plantIds.has(id)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${id} (${field}) not found.` });
      }
    }
    if (item.truckId != null && !truckIds.has(item.truckId)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Truck ${item.truckId} not found.` });
    }
  }
}

function parseDateOnly(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function formatDateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function addDays(value: Date, days: number) {
  const next = new Date(value);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function clampDateRange(
  startDate: string,
  endDate: string,
  effectiveStart: string,
  effectiveEnd: string | null,
) {
  const clampedStart = effectiveStart > startDate ? effectiveStart : startDate;
  const clampedEnd = effectiveEnd && effectiveEnd < endDate ? effectiveEnd : endDate;
  if (clampedStart > clampedEnd) return null;
  return { startDate: clampedStart, endDate: clampedEnd };
}

async function applyRosterTemplatesForRange(
  ctx: Context,
  input: { templateIds: string[]; startDate: string; endDate: string },
) {
  const templates = await Promise.all(
    input.templateIds.map((templateId) => ctx.repositories.shiftTemplate.getById(templateId, ctx.tenantId)),
  );
  const missingTemplateId = templates.findIndex((template) => !template);
  if (missingTemplateId >= 0) {
    throwNotFound("ShiftTemplate", input.templateIds[missingTemplateId]);
  }

  const [workers, existingAssignments] = await Promise.all([
    ctx.repositories.worker.listByTenant(ctx.tenantId),
    ctx.repositories.scheduleAssignment.listByDateRange(ctx.tenantId, input.startDate, input.endDate),
  ]);

  const activeWorkers = new Map(
    workers
      .filter((worker) => worker.status === "active")
      .map((worker) => [worker.id, worker]),
  );

  const protectedAssignmentKeys = new Set(
    existingAssignments
      .filter((assignment) => assignment.source !== "template")
      .map((assignment) => `${assignment.workerId}:${assignment.date}`),
  );

  const nextAssignments = new Map<string, {
    id: string;
    tenantId: string;
    data: z.infer<typeof scheduleAssignmentCreateSchema>;
    userId?: string;
  }>();

  for (const template of templates) {
    if (!template) continue;
    const effectiveRange = clampDateRange(
      input.startDate,
      input.endDate,
      template.effectiveStart,
      template.effectiveEnd,
    );
    if (!effectiveRange) continue;

    const dayMap = new Map(template.days.map((day) => [day.dayOfWeek, day]));
    const memberWorkerIds = template.workerIds.filter((workerId) => {
      const worker = activeWorkers.get(workerId);
      return worker && worker.workerType === template.workerType;
    });

    const start = parseDateOnly(effectiveRange.startDate);
    const end = parseDateOnly(effectiveRange.endDate);

    for (let dateCursor = new Date(start); dateCursor <= end; dateCursor = addDays(dateCursor, 1)) {
      const dateStr = formatDateOnly(dateCursor);
      const dayConfig = dayMap.get(dateCursor.getUTCDay());

      for (const workerId of memberWorkerIds) {
        const worker = activeWorkers.get(workerId);
        if (!worker) continue;
        const assignmentKey = `${workerId}:${dateStr}`;
        if (protectedAssignmentKeys.has(assignmentKey)) continue;

        if (dayConfig) {
          const assignedPlantId = dayConfig.assignedPlantId ?? template.plantId ?? worker.homePlantId;
          nextAssignments.set(assignmentKey, {
            id: generateId("asgn"),
            tenantId: ctx.tenantId,
            data: {
              workerId,
              date: dateStr,
              isOff: false,
              startTime: dayConfig.startTime,
              endTime: dayConfig.endTime ?? null,
              deadheadPlantId: assignedPlantId,
              assignedPlantId,
              status: "scheduled",
              source: "template",
              shiftTemplateId: template.id,
            },
            userId: ctx.user?.id,
          });
          continue;
        }

        nextAssignments.set(assignmentKey, {
          id: generateId("asgn"),
          tenantId: ctx.tenantId,
          data: {
            workerId,
            date: dateStr,
            isOff: true,
            offReason: "rest_day",
            status: "scheduled",
            source: "template",
            shiftTemplateId: template.id,
          },
          userId: ctx.user?.id,
        });
      }
    }
  }

  const selectedTemplateIds = new Set(input.templateIds);
  const staleTemplateAssignmentIds = existingAssignments
    .filter((assignment) => assignment.source === "template" && assignment.shiftTemplateId && selectedTemplateIds.has(assignment.shiftTemplateId))
    .filter((assignment) => !protectedAssignmentKeys.has(`${assignment.workerId}:${assignment.date}`))
    .filter((assignment) => !nextAssignments.has(`${assignment.workerId}:${assignment.date}`))
    .map((assignment) => assignment.id);

  if (staleTemplateAssignmentIds.length > 0) {
    await ctx.repositories.scheduleAssignment.softDeleteMany(ctx.tenantId, staleTemplateAssignmentIds);
  }

  if (nextAssignments.size === 0) return [];
  return ctx.repositories.scheduleAssignment.bulkCreate(Array.from(nextAssignments.values()));
}

export const scheduleRouter = router({
  /* ---------------------------------------------------------------- */
  /*  Assignments                                                      */
  /* ---------------------------------------------------------------- */

  listByDate: permissionProcedure("dispatch", "read")
    .input(dateInput)
    .query(({ ctx, input }) =>
      ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, input.date)),

  listByDateRange: permissionProcedure("dispatch", "read")
    .input(dateRangeInput)
    .query(({ ctx, input }) =>
      ctx.repositories.scheduleAssignment.listByDateRange(ctx.tenantId, input.startDate, input.endDate)),

  listByWorker: permissionProcedure("dispatch", "read")
    .input(z.object({ workerId: z.string() }).merge(dateRangeInput))
    .query(({ ctx, input }) =>
      ctx.repositories.scheduleAssignment.listByWorker(ctx.tenantId, input.workerId, input.startDate, input.endDate)),

  upsertAssignment: permissionProcedure("dispatch", "write")
    .input(scheduleAssignmentCreateSchema)
    .mutation(async ({ ctx, input }) => {
      await assertAssignmentRefs(ctx.repositories, ctx.tenantId, [input]);
      const id = generateId("asgn");
      try {
        return await ctx.repositories.scheduleAssignment.create(id, ctx.tenantId, input, ctx.user?.id);
      } catch (err) {
        handleUniqueConstraint(err, "An assignment already exists for this worker on this date.");
      }
    }),

  bulkUpsert: permissionProcedure("dispatch", "write")
    .input(z.object({ assignments: z.array(scheduleAssignmentCreateSchema).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      await assertAssignmentRefs(ctx.repositories, ctx.tenantId, input.assignments);
      const items = input.assignments.map((data) => ({
        id: generateId("asgn"),
        tenantId: ctx.tenantId,
        data,
        userId: ctx.user?.id,
      }));
      return ctx.repositories.scheduleAssignment.bulkCreate(items);
    }),

  updateAssignment: permissionProcedure("dispatch", "write")
    .input(z.object({ assignmentId: z.string() }).merge(scheduleAssignmentUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { assignmentId, ...data } = input;
      await assertAssignmentRefs(ctx.repositories, ctx.tenantId, [data]);
      const updated = await ctx.repositories.scheduleAssignment.update(assignmentId, ctx.tenantId, data);
      if (!updated) throwNotFound("ScheduleAssignment", assignmentId);
      return updated;
    }),

  toggleOff: permissionProcedure("dispatch", "write")
    .input(z.object({ assignmentId: z.string(), isOff: z.boolean(), offReason: offReasonSchema.nullable().optional() }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.scheduleAssignment.update(input.assignmentId, ctx.tenantId, {
        isOff: input.isOff,
        offReason: input.isOff ? (input.offReason ?? "rest_day") : null,
      });
      if (!updated) throwNotFound("ScheduleAssignment", input.assignmentId);
      return updated;
    }),

  deleteAssignment: permissionProcedure("dispatch", "write")
    .input(z.object({ assignmentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.scheduleAssignment.softDelete(input.assignmentId, ctx.tenantId);
      if (!deleted) throwNotFound("ScheduleAssignment", input.assignmentId);
      return { success: true };
    }),

  /* ---------------------------------------------------------------- */
  /*  Plant Staffing Demands                                           */
  /* ---------------------------------------------------------------- */

  listDemands: permissionProcedure("dispatch", "read")
    .input(dateInput)
    .query(({ ctx, input }) =>
      ctx.repositories.plantStaffingDemand.listByDate(ctx.tenantId, input.date)),

  listDemandsByRange: permissionProcedure("dispatch", "read")
    .input(dateRangeInput)
    .query(({ ctx, input }) =>
      ctx.repositories.plantStaffingDemand.listByDateRange(ctx.tenantId, input.startDate, input.endDate)),

  upsertDemand: permissionProcedure("dispatch", "write")
    .input(plantStaffingDemandUpsertSchema)
    .mutation(async ({ ctx, input }) => {
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) throwNotFound("Plant", input.plantId);
      const id = generateId("psd");
      return ctx.repositories.plantStaffingDemand.upsert(id, ctx.tenantId, input, ctx.user?.id);
    }),

  /** Computed coverage: demands vs actual assignments for a date */
  coverage: permissionProcedure("dispatch", "read")
    .input(dateInput)
    .query(async ({ ctx, input }) => {
      const [demands, assignments, workers] = await Promise.all([
        ctx.repositories.plantStaffingDemand.listByDate(ctx.tenantId, input.date),
        ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, input.date),
        ctx.repositories.worker.listByTenant(ctx.tenantId),
      ]);

      const workerTypeById = new Map(workers.map((worker) => [worker.id, worker.workerType]));
      const assignedByPlantAndType = new Map<string, number>();
      for (const a of assignments) {
        if (a.isOff || !a.assignedPlantId) continue;
        const workerType = workerTypeById.get(a.workerId);
        if (!workerType) continue;
        const key = `${a.assignedPlantId}:${workerType}`;
        assignedByPlantAndType.set(key, (assignedByPlantAndType.get(key) ?? 0) + 1);
      }

      return demands.map((d) => {
        const assigned = assignedByPlantAndType.get(`${d.plantId}:${d.workerType}`) ?? 0;
        return {
          plantId: d.plantId,
          workerType: d.workerType,
          workersNeeded: d.workersNeeded,
          workersAssigned: assigned,
          gap: assigned - d.workersNeeded,
        };
      });
    }),

  /* ---------------------------------------------------------------- */
  /*  Roster Templates                                                 */
  /* ---------------------------------------------------------------- */

  listTemplates: permissionProcedure("dispatch", "read")
    .input(z.object({ activeOnly: z.boolean().default(true) }).optional())
    .query(({ ctx, input }) =>
      ctx.repositories.shiftTemplate.listByTenant(ctx.tenantId, input?.activeOnly ?? true)),

  getTemplate: permissionProcedure("dispatch", "read")
    .input(z.object({ templateId: z.string() }))
    .query(async ({ ctx, input }) => {
      const template = await ctx.repositories.shiftTemplate.getById(input.templateId, ctx.tenantId);
      if (!template) throwNotFound("ShiftTemplate", input.templateId);
      return template;
    }),

  createTemplate: permissionProcedure("dispatch", "write")
    .input(shiftTemplateCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("stpl");
      const dayIds = input.days.map(() => generateId("stpd"));
      const workerMembershipIds = input.workerIds.map(() => generateId("stwm"));
      return ctx.repositories.shiftTemplate.create(id, ctx.tenantId, input, dayIds, workerMembershipIds, ctx.user?.id);
    }),

  updateTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }).merge(shiftTemplateUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { templateId, ...data } = input;
      const dayIds = data.days?.map(() => generateId("stpd"));
      const workerMembershipIds = data.workerIds?.map(() => generateId("stwm"));
      const updated = await ctx.repositories.shiftTemplate.update(
        templateId,
        ctx.tenantId,
        data,
        dayIds,
        workerMembershipIds,
      );
      if (!updated) throwNotFound("ShiftTemplate", templateId);
      return updated;
    }),

  deleteTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.shiftTemplate.softDelete(input.templateId, ctx.tenantId);
      if (!deleted) throwNotFound("ShiftTemplate", input.templateId);
      return { success: true };
    }),

  applyRosterTemplates: permissionProcedure("dispatch", "write")
    .input(z.object({ templateIds: z.array(z.string()).min(1).max(20) }).merge(dateRangeInput))
    .mutation(({ ctx, input }) => applyRosterTemplatesForRange(ctx, input)),

  /** Backward-compatible single-template alias. */
  generateFromTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }).merge(dateRangeInput))
    .mutation(({ ctx, input }) =>
      applyRosterTemplatesForRange(ctx, {
        templateIds: [input.templateId],
        startDate: input.startDate,
        endDate: input.endDate,
      })),

  /* ---------------------------------------------------------------- */
  /*  Demand Templates                                                 */
  /* ---------------------------------------------------------------- */

  listDemandTemplates: permissionProcedure("dispatch", "read")
    .input(z.object({ activeOnly: z.boolean().default(true) }).optional())
    .query(({ ctx, input }) =>
      ctx.repositories.demandTemplate.listByTenant(ctx.tenantId, input?.activeOnly ?? true)),

  getDemandTemplate: permissionProcedure("dispatch", "read")
    .input(z.object({ templateId: z.string() }))
    .query(async ({ ctx, input }) => {
      const template = await ctx.repositories.demandTemplate.getById(input.templateId, ctx.tenantId);
      if (!template) throwNotFound("DemandTemplate", input.templateId);
      return template;
    }),

  createDemandTemplate: permissionProcedure("dispatch", "write")
    .input(demandTemplateCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("dtpl");
      const dayIds = input.days.map(() => generateId("dtpd"));
      return ctx.repositories.demandTemplate.create(id, ctx.tenantId, input, dayIds, ctx.user?.id);
    }),

  updateDemandTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }).merge(demandTemplateUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { templateId, ...data } = input;
      const dayIds = data.days?.map(() => generateId("dtpd"));
      const updated = await ctx.repositories.demandTemplate.update(templateId, ctx.tenantId, data, dayIds);
      if (!updated) throwNotFound("DemandTemplate", templateId);
      return updated;
    }),

  deleteDemandTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.demandTemplate.softDelete(input.templateId, ctx.tenantId);
      if (!deleted) throwNotFound("DemandTemplate", input.templateId);
      return { success: true };
    }),

  applyDemandTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }).merge(dateRangeInput))
    .mutation(async ({ ctx, input }) => {
      const template = await ctx.repositories.demandTemplate.getById(input.templateId, ctx.tenantId);
      if (!template) throwNotFound("DemandTemplate", input.templateId);

      const effectiveRange = clampDateRange(
        input.startDate,
        input.endDate,
        template.effectiveStart,
        template.effectiveEnd,
      );

      const existingDemands = await ctx.repositories.plantStaffingDemand.listByDateRange(
        ctx.tenantId,
        input.startDate,
        input.endDate,
      );

      const protectedDemandKeys = new Set(
        existingDemands
          .filter((demand) => demand.source !== "template")
          .map((demand) => `${demand.plantId}:${demand.date}:${demand.workerType}`),
      );

      const nextDemands = new Map<string, z.infer<typeof plantStaffingDemandUpsertSchema>>();
      if (effectiveRange) {
        const daysByWeekday = new Map<number, typeof template.days>();
        for (const day of template.days) {
          const rows = daysByWeekday.get(day.dayOfWeek) ?? [];
          rows.push(day);
          daysByWeekday.set(day.dayOfWeek, rows);
        }

        const start = parseDateOnly(effectiveRange.startDate);
        const end = parseDateOnly(effectiveRange.endDate);
        for (let dateCursor = new Date(start); dateCursor <= end; dateCursor = addDays(dateCursor, 1)) {
          const dateStr = formatDateOnly(dateCursor);
          const dayRows = daysByWeekday.get(dateCursor.getUTCDay()) ?? [];
          for (const day of dayRows) {
            const demandKey = `${day.plantId}:${dateStr}:${template.workerType}`;
            if (protectedDemandKeys.has(demandKey)) continue;
            nextDemands.set(demandKey, {
              plantId: day.plantId,
              date: dateStr,
              workerType: template.workerType,
              workersNeeded: day.workersNeeded,
              source: "template",
              demandTemplateId: template.id,
            });
          }
        }
      }

      const staleDemandIds = existingDemands
        .filter((demand) => demand.source === "template" && demand.demandTemplateId === template.id)
        .filter((demand) => !nextDemands.has(`${demand.plantId}:${demand.date}:${demand.workerType}`))
        .map((demand) => demand.id);

      if (staleDemandIds.length > 0) {
        await ctx.repositories.plantStaffingDemand.deleteByIds(ctx.tenantId, staleDemandIds);
      }

      return Promise.all(
        Array.from(nextDemands.values()).map((demand) =>
          ctx.repositories.plantStaffingDemand.upsert(
            generateId("psd"),
            ctx.tenantId,
            demand,
            ctx.user?.id,
          )),
      );
    }),
});
