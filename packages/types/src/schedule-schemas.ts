import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Shared enums                                                        */
/* ------------------------------------------------------------------ */

export const scheduleAssignmentStatusSchema = z.enum([
  "scheduled",
  "confirmed",
  "completed",
  "no_show",
  "cancelled",
]);

export const scheduleSourceSchema = z.enum(["template", "manual", "copilot"]);

export const offReasonSchema = z.enum([
  "pto",
  "sick",
  "personal",
  "rest_day",
  "bereavement",
  "jury_duty",
  "union_leave",
  "suspension",
  "unscheduled",
]);

export const staffingDemandSourceSchema = z.enum(["manual", "forecast", "copilot", "template"]);

export const staffingWorkerTypeSchema = z.enum([
  "driver",
  "maintenance",
  "support",
  "yard",
]);

const timeRegex = /^\d{2}:\d{2}$/;

/* ------------------------------------------------------------------ */
/*  Schedule Assignments                                                */
/* ------------------------------------------------------------------ */

export const scheduleAssignmentCreateSchema = z.object({
  workerId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isOff: z.boolean().default(false),
  offReason: offReasonSchema.nullable().optional(),
  startTime: z.string().regex(timeRegex).nullable().optional(),
  endTime: z.string().regex(timeRegex).nullable().optional(),
  deadheadPlantId: z.string().nullable().optional(),
  assignedPlantId: z.string().nullable().optional(),
  reportPlantId: z.string().nullable().optional(),
  truckId: z.string().nullable().optional(),
  status: scheduleAssignmentStatusSchema.default("scheduled"),
  source: scheduleSourceSchema.default("manual"),
  shiftTemplateId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const scheduleAssignmentUpdateSchema = scheduleAssignmentCreateSchema.partial();

export type ScheduleAssignmentCreateInput = z.infer<typeof scheduleAssignmentCreateSchema>;
export type ScheduleAssignmentUpdateInput = z.infer<typeof scheduleAssignmentUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  Plant Staffing Demands                                              */
/* ------------------------------------------------------------------ */

export const plantStaffingDemandUpsertSchema = z.object({
  plantId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  workerType: staffingWorkerTypeSchema.default("driver"),
  workersNeeded: z.number().int().min(0),
  source: staffingDemandSourceSchema.default("manual"),
  demandTemplateId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export type PlantStaffingDemandUpsertInput = z.infer<typeof plantStaffingDemandUpsertSchema>;

/* ------------------------------------------------------------------ */
/*  Shift Templates                                                     */
/* ------------------------------------------------------------------ */

export const shiftTemplateDaySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(timeRegex),
  endTime: z.string().regex(timeRegex).nullable().optional(),
  deadheadPlantId: z.string().nullable().optional(),
  assignedPlantId: z.string().nullable().optional(),
});

export const shiftTemplateCreateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().nullable().optional(),
  workerType: staffingWorkerTypeSchema.default("driver"),
  plantId: z.string().nullable().optional(),
  workerIds: z.array(z.string().min(1)).min(1).max(200),
  effectiveStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  isActive: z.boolean().default(true),
  days: z.array(shiftTemplateDaySchema).min(1).max(7),
});

export const shiftTemplateUpdateSchema = shiftTemplateCreateSchema.partial();

export type ShiftTemplateDayInput = z.infer<typeof shiftTemplateDaySchema>;
export type ShiftTemplateCreateInput = z.infer<typeof shiftTemplateCreateSchema>;
export type ShiftTemplateUpdateInput = z.infer<typeof shiftTemplateUpdateSchema>;
export type RosterTemplateDayInput = ShiftTemplateDayInput;
export type RosterTemplateCreateInput = ShiftTemplateCreateInput;
export type RosterTemplateUpdateInput = ShiftTemplateUpdateInput;

/* ------------------------------------------------------------------ */
/*  Demand Templates                                                   */
/* ------------------------------------------------------------------ */

export const demandTemplateDaySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  plantId: z.string().min(1),
  workersNeeded: z.number().int().min(0),
});

export const demandTemplateCreateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().nullable().optional(),
  workerType: staffingWorkerTypeSchema.default("driver"),
  effectiveStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  isActive: z.boolean().default(true),
  days: z.array(demandTemplateDaySchema).min(1).max(140),
});

export const demandTemplateUpdateSchema = demandTemplateCreateSchema.partial();

export type DemandTemplateDayInput = z.infer<typeof demandTemplateDaySchema>;
export type DemandTemplateCreateInput = z.infer<typeof demandTemplateCreateSchema>;
export type DemandTemplateUpdateInput = z.infer<typeof demandTemplateUpdateSchema>;
