import {
  scheduleAssignmentCreateSchema,
  scheduleAssignmentUpdateSchema,
  shiftTemplateCreateSchema,
  shiftTemplateUpdateSchema,
  plantStaffingDemandUpsertSchema,
  offReasonSchema,
} from "@dcop/types";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

const dateInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const dateRangeInput = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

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
      const worker = await ctx.repositories.worker.getById(input.workerId, ctx.tenantId);
      if (!worker) throwNotFound("Worker", input.workerId);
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
      const [demands, assignments] = await Promise.all([
        ctx.repositories.plantStaffingDemand.listByDate(ctx.tenantId, input.date),
        ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, input.date),
      ]);

      // Count assigned (non-off) workers per plant
      const assignedByPlant = new Map<string, number>();
      for (const a of assignments) {
        if (!a.isOff && a.assignedPlantId) {
          assignedByPlant.set(a.assignedPlantId, (assignedByPlant.get(a.assignedPlantId) ?? 0) + 1);
        }
      }

      return demands.map((d) => {
        const assigned = assignedByPlant.get(d.plantId) ?? 0;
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
  /*  Shift Templates                                                  */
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
      return ctx.repositories.shiftTemplate.create(id, ctx.tenantId, input, dayIds, ctx.user?.id);
    }),

  updateTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }).merge(shiftTemplateUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { templateId, ...data } = input;
      const dayIds = data.days?.map(() => generateId("stpd"));
      const updated = await ctx.repositories.shiftTemplate.update(templateId, ctx.tenantId, data, dayIds);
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

  /** Generate assignments from a template for a date range */
  generateFromTemplate: permissionProcedure("dispatch", "write")
    .input(z.object({ templateId: z.string() }).merge(dateRangeInput))
    .mutation(async ({ ctx, input }) => {
      const template = await ctx.repositories.shiftTemplate.getById(input.templateId, ctx.tenantId);
      if (!template) throwNotFound("ShiftTemplate", input.templateId);

      // Build a lookup of day-of-week -> template day config
      const dayMap = new Map(template.days.map((d) => [d.dayOfWeek, d]));

      // Get all active workers of the matching type for the template's plant
      const workers = await ctx.repositories.worker.listByType(ctx.tenantId, template.workerType);
      const eligibleWorkers = template.plantId
        ? workers.filter((w) => w.homePlantId === template.plantId)
        : workers;

      // Generate assignments for each date in range
      const assignments: Array<{ id: string; tenantId: string; data: z.infer<typeof scheduleAssignmentCreateSchema>; userId?: string }> = [];
      const start = new Date(input.startDate);
      const end = new Date(input.endDate);

      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dow = d.getDay(); // 0=Sun
        const dayConfig = dayMap.get(dow);
        const dateStr = d.toISOString().slice(0, 10);

        for (const worker of eligibleWorkers) {
          if (dayConfig) {
            assignments.push({
              id: generateId("asgn"),
              tenantId: ctx.tenantId,
              data: {
                workerId: worker.id,
                date: dateStr,
                isOff: false,
                startTime: dayConfig.startTime,
                endTime: dayConfig.endTime ?? null,
                deadheadPlantId: dayConfig.deadheadPlantId ?? template.plantId ?? worker.homePlantId,
                assignedPlantId: dayConfig.assignedPlantId ?? template.plantId ?? worker.homePlantId,
                status: "scheduled",
                source: "template",
                shiftTemplateId: template.id,
              },
              userId: ctx.user?.id,
            });
          } else {
            // No template day = off day
            assignments.push({
              id: generateId("asgn"),
              tenantId: ctx.tenantId,
              data: {
                workerId: worker.id,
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

      if (assignments.length === 0) return [];
      return ctx.repositories.scheduleAssignment.bulkCreate(assignments);
    }),
});
