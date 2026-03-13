import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const tenants = pgTable(
  "tenants",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    timezone: text("timezone").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    slugIdx: uniqueIndex("tenants_slug_idx").on(table.slug),
  }),
);

export const trucks = pgTable(
  "trucks",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id").notNull(),
    name: text("name").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    speed: doublePrecision("speed").notNull(),
    heading: doublePrecision("heading").notNull(),
    status: text("status").notNull(),
    currentTicketId: text("current_ticket_id"),
    drumLoadedYd: doublePrecision("drum_loaded_yd").notNull(),
    drumTimeMin: doublePrecision("drum_time_min").notNull(),
    driverId: text("driver_id").notNull(),
    driverHoursRemaining: doublePrecision("driver_hours_remaining").notNull(),
    homePlantId: text("home_plant_id").notNull(),
    lastGpsUpdate: timestamp("last_gps_update", { withTimezone: true, mode: "date" }).notNull(),
    lastDispatchUpdate: timestamp("last_dispatch_update", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => ({
    tenantIdx: index("trucks_tenant_idx").on(table.tenantId),
  }),
);

export const plants = pgTable(
  "plants",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id").notNull(),
    name: text("name").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    status: text("status").notNull(),
    cementSiloPct: doublePrecision("cement_silo_pct").notNull(),
    aggBinLevels: jsonb("agg_bin_levels").$type<Record<string, number>>().notNull(),
    batchQueueCount: integer("batch_queue_count").notNull(),
    currentBatchTicketId: text("current_batch_ticket_id"),
    avgBatchCycleMin: doublePrecision("avg_batch_cycle_min").notNull(),
    trucksOnYard: integer("trucks_on_yard").notNull(),
    lastUpdate: timestamp("last_update", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => ({
    tenantIdx: index("plants_tenant_idx").on(table.tenantId),
  }),
);

export const tickets = pgTable(
  "tickets",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id").notNull(),
    orderId: text("order_id").notNull(),
    customerId: text("customer_id").notNull(),
    plantId: text("plant_id").notNull(),
    truckId: text("truck_id").notNull(),
    mixId: text("mix_id").notNull(),
    quantityYd: doublePrecision("quantity_yd").notNull(),
    status: text("status").notNull(),
    scheduledTime: timestamp("scheduled_time", { withTimezone: true, mode: "date" }).notNull(),
    batchStartTime: timestamp("batch_start_time", { withTimezone: true, mode: "date" }),
    batchEndTime: timestamp("batch_end_time", { withTimezone: true, mode: "date" }),
    departPlantTime: timestamp("depart_plant_time", { withTimezone: true, mode: "date" }),
    arriveAtSiteTime: timestamp("arrive_at_site_time", { withTimezone: true, mode: "date" }),
    startPourTime: timestamp("start_pour_time", { withTimezone: true, mode: "date" }),
    endPourTime: timestamp("end_pour_time", { withTimezone: true, mode: "date" }),
    departSiteTime: timestamp("depart_site_time", { withTimezone: true, mode: "date" }),
    returnPlantTime: timestamp("return_plant_time", { withTimezone: true, mode: "date" }),
    actualWeights: jsonb("actual_weights").$type<Record<string, number> | null>(),
    waterAdded: doublePrecision("water_added"),
    slump: doublePrecision("slump"),
    createdBy: text("created_by").notNull(),
    copilotReasoning: text("copilot_reasoning"),
    copilotConfidence: doublePrecision("copilot_confidence"),
    dispatcherOverride: boolean("dispatcher_override").notNull(),
    overrideDetails: text("override_details"),
    predictedEtaToSite: integer("predicted_eta_to_site"),
    predictedDrumTime: integer("predicted_drum_time"),
    predictedWaitAtSite: integer("predicted_wait_at_site"),
    predictedRoundTrip: integer("predicted_round_trip"),
  },
  (table) => ({
    tenantIdx: index("tickets_tenant_idx").on(table.tenantId),
    tenantScheduleIdx: index("tickets_tenant_schedule_idx").on(table.tenantId, table.scheduledTime),
  }),
);

export const copilotSuggestions = pgTable(
  "copilot_suggestions",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true, mode: "date" }).notNull(),
    type: text("type").notNull(),
    severity: text("severity").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    reasoning: text("reasoning").notNull(),
    confidence: doublePrecision("confidence").notNull(),
    suggestedAction: jsonb("suggested_action").$type<Record<string, unknown> | null>(),
    relatedEntities: jsonb("related_entities").$type<{
      truckIds?: string[];
      ticketIds?: string[];
      orderIds?: string[];
      plantIds?: string[];
      customerIds?: string[];
    }>().notNull(),
    dispatcherResponse: text("dispatcher_response"),
    dispatcherModification: text("dispatcher_modification"),
    respondedAt: timestamp("responded_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("copilot_suggestions_tenant_idx").on(table.tenantId),
    pendingIdx: index("copilot_suggestions_pending_idx").on(table.tenantId, table.dispatcherResponse),
  }),
);
