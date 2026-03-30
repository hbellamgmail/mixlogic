import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/*  Schedule Assignments                                                */
/* ------------------------------------------------------------------ */

export const scheduleAssignments = pgTable(
  "schedule_assignments",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    workerId: text("worker_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),

    // Off-day
    isOff: boolean("is_off").notNull().default(false),
    offReason: text("off_reason"),

    // Shift timing
    startTime: text("start_time"),
    endTime: text("end_time"),

    // Driver plant assignment
    deadheadPlantId: text("deadhead_plant_id"),
    assignedPlantId: text("assigned_plant_id"),

    // Non-driver plant assignment
    reportPlantId: text("report_plant_id"),

    // Truck (drivers only)
    truckId: text("truck_id"),

    // Status & source
    status: text("status").notNull().default("scheduled"),
    source: text("source").notNull().default("manual"),
    shiftTemplateId: text("shift_template_id"),

    // Metadata
    notes: text("notes"),
    createdByUserId: text("created_by_user_id"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: "date" }),

    // Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    index("schedule_assignments_tenant_idx").on(t.tenantId),
    index("schedule_assignments_tenant_date_idx").on(t.tenantId, t.date),
    uniqueIndex("schedule_assignments_worker_date_idx").on(t.tenantId, t.workerId, t.date),
    index("schedule_assignments_plant_date_idx").on(t.tenantId, t.assignedPlantId, t.date),
  ],
);

/* ------------------------------------------------------------------ */
/*  Plant Staffing Demands                                              */
/* ------------------------------------------------------------------ */

export const plantStaffingDemands = pgTable(
  "plant_staffing_demands",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    plantId: text("plant_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    workerType: text("worker_type").notNull().default("driver"),
    workersNeeded: integer("workers_needed").notNull(),
    source: text("source").notNull().default("manual"),
    demandTemplateId: text("demand_template_id"),
    notes: text("notes"),
    createdByUserId: text("created_by_user_id"),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("plant_staffing_demands_lookup_idx").on(t.tenantId, t.plantId, t.date, t.workerType),
    index("plant_staffing_demands_date_idx").on(t.tenantId, t.date),
    index("plant_staffing_demands_template_idx").on(t.tenantId, t.demandTemplateId, t.date),
  ],
);

/* ------------------------------------------------------------------ */
/*  Shift Templates                                                     */
/* ------------------------------------------------------------------ */

export const shiftTemplates = pgTable(
  "shift_templates",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    workerType: text("worker_type").notNull().default("driver"),
    plantId: text("plant_id"),
    effectiveStart: date("effective_start", { mode: "string" }).notNull(),
    effectiveEnd: date("effective_end", { mode: "string" }),
    isActive: boolean("is_active").notNull().default(true),
    createdByUserId: text("created_by_user_id"),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    index("shift_templates_tenant_idx").on(t.tenantId),
    index("shift_templates_tenant_active_idx").on(t.tenantId, t.isActive),
  ],
);

/* ------------------------------------------------------------------ */
/*  Shift Template Days                                                 */
/* ------------------------------------------------------------------ */

export const shiftTemplateDays = pgTable(
  "shift_template_days",
  {
    id: text("id").primaryKey(),
    shiftTemplateId: text("shift_template_id").notNull(),
    dayOfWeek: smallint("day_of_week").notNull(), // 0=Sun ... 6=Sat
    startTime: text("start_time").notNull(),
    endTime: text("end_time"),
    deadheadPlantId: text("deadhead_plant_id"),
    assignedPlantId: text("assigned_plant_id"),
  },
  (t) => [
    index("shift_template_days_template_idx").on(t.shiftTemplateId),
    uniqueIndex("shift_template_days_unique_idx").on(t.shiftTemplateId, t.dayOfWeek),
  ],
);

export const shiftTemplateWorkers = pgTable(
  "shift_template_workers",
  {
    id: text("id").primaryKey(),
    shiftTemplateId: text("shift_template_id").notNull(),
    workerId: text("worker_id").notNull(),
  },
  (t) => [
    index("shift_template_workers_template_idx").on(t.shiftTemplateId),
    uniqueIndex("shift_template_workers_unique_idx").on(t.shiftTemplateId, t.workerId),
  ],
);

/* ------------------------------------------------------------------ */
/*  Demand Templates                                                   */
/* ------------------------------------------------------------------ */

export const demandTemplates = pgTable(
  "demand_templates",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    workerType: text("worker_type").notNull().default("driver"),
    effectiveStart: date("effective_start", { mode: "string" }).notNull(),
    effectiveEnd: date("effective_end", { mode: "string" }),
    isActive: boolean("is_active").notNull().default(true),
    createdByUserId: text("created_by_user_id"),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    index("demand_templates_tenant_idx").on(t.tenantId),
    index("demand_templates_tenant_active_idx").on(t.tenantId, t.isActive),
  ],
);

export const demandTemplateDays = pgTable(
  "demand_template_days",
  {
    id: text("id").primaryKey(),
    demandTemplateId: text("demand_template_id").notNull(),
    dayOfWeek: smallint("day_of_week").notNull(),
    plantId: text("plant_id").notNull(),
    workersNeeded: integer("workers_needed").notNull(),
  },
  (t) => [
    index("demand_template_days_template_idx").on(t.demandTemplateId),
    uniqueIndex("demand_template_days_unique_idx").on(t.demandTemplateId, t.dayOfWeek, t.plantId),
  ],
);
