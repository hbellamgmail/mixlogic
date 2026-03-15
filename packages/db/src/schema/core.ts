import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import type {
  Address,
  DotPrequalification,
  FeatureFlags,
  OperationalDefaults,
  StateLicense,
  TenantCertification,
} from "@dcop/types";

export const tenants = pgTable(
  "tenants",
  {
    // A. Identity
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    legalName: text("legal_name"),
    externalId: text("external_id"),
    logoUrl: text("logo_url"),
    brandColor: text("brand_color"),

    // B. Business Profile — General
    companyType: text("company_type").notNull().default("producer"),
    businessLines: text("business_lines").array().notNull().default(["ready_mix"]),
    primaryEmail: text("primary_email").notNull().default(""),
    billingEmail: text("billing_email"),
    phone: text("phone"),
    website: text("website"),
    address: jsonb("address").$type<Address | null>(),

    // C. Business Profile — Industry
    dotNumber: text("dot_number"),
    mcNumber: text("mc_number"),
    taxId: text("tax_id"),
    naicsCode: text("naics_code"),
    nrmcaMemberId: text("nrmca_member_id"),
    certifications: jsonb("certifications").$type<TenantCertification[] | null>(),
    stateContractorLicenses: jsonb("state_contractor_licenses").$type<StateLicense[] | null>(),
    dotPrequalifications: jsonb("dot_prequalifications").$type<DotPrequalification[] | null>(),

    // D. Operational Scale
    plantCount: integer("plant_count").notNull().default(0),
    fleetSize: integer("fleet_size").notNull().default(0),
    driverCount: integer("driver_count").notNull().default(0),
    serviceRadiusMiles: integer("service_radius_miles"),
    operatesOwnFleet: boolean("operates_own_fleet").notNull().default(true),
    hasCentralDispatch: boolean("has_central_dispatch").notNull().default(true),

    // E. Subscription & Billing
    stripeCustomerId: text("stripe_customer_id"),
    billingProvider: text("billing_provider").notNull().default("stripe"),
    planTier: text("plan_tier").notNull().default("trial"),
    planSeats: integer("plan_seats").notNull().default(5),
    planPlantLimit: integer("plan_plant_limit").notNull().default(1),
    planTruckLimit: integer("plan_truck_limit").notNull().default(10),
    billingCurrency: text("billing_currency").notNull().default("USD"),
    taxExempt: boolean("tax_exempt").notNull().default(false),

    // F. Configuration & Preferences
    timezone: text("timezone").notNull(),
    locale: text("locale").notNull().default("en-US"),
    unitSystem: text("unit_system").notNull().default("imperial"),
    currency: text("currency").notNull().default("USD"),
    fiscalYearStartMonth: smallint("fiscal_year_start_month").notNull().default(1),
    dispatchMode: text("dispatch_mode").notNull().default("copilot_suggest"),
    copilotConfidenceThreshold: doublePrecision("copilot_confidence_threshold").notNull().default(0.85),
    features: jsonb("features").$type<FeatureFlags>().notNull().default({
      qcModule: false,
      gpsTracking: true,
      creditCheck: false,
      driverHos: true,
      asphaltModule: false,
      pumpScheduling: false,
      customerPortal: false,
      advancedAnalytics: false,
    }),
    operationalDefaults: jsonb("operational_defaults").$type<OperationalDefaults>().notNull().default({
      defaultDrumTimeLimitMin: 90,
      shortLoadThresholdYd: 4,
      overtimeStartHour: 17,
      saturdayRateMultiplier: 1.5,
      defaultPourWindowMin: 60,
      minLoadSizeYd: 1,
      maxLoadsPerTruck: 10,
      washoutTimeSec: 300,
    }),

    // G. Security & Compliance
    ssoEnabled: boolean("sso_enabled").notNull().default(false),
    ssoProvider: text("sso_provider"),
    ssoConnectionId: text("sso_connection_id"),
    ssoDomain: text("sso_domain"),
    mfaRequired: boolean("mfa_required").notNull().default(false),
    dataRetentionDays: integer("data_retention_days").notNull().default(2555),
    dataResidencyRegion: text("data_residency_region"),

    // H. Lifecycle
    status: text("status").notNull().default("pending_setup"),
    onboardingStep: text("onboarding_step"),
    onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true, mode: "date" }),
    trialStart: timestamp("trial_start", { withTimezone: true, mode: "date" }),
    trialEnd: timestamp("trial_end", { withTimezone: true, mode: "date" }),
    activatedAt: timestamp("activated_at", { withTimezone: true, mode: "date" }),
    suspendedAt: timestamp("suspended_at", { withTimezone: true, mode: "date" }),
    suspensionReason: text("suspension_reason"),
    churnedAt: timestamp("churned_at", { withTimezone: true, mode: "date" }),
    churnReason: text("churn_reason"),

    // I. Metadata
    parentTenantId: text("parent_tenant_id"),
    tags: text("tags").array().notNull().default([]),
    publicMetadata: jsonb("public_metadata").$type<Record<string, unknown>>().notNull().default({}),
    privateMetadata: jsonb("private_metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    createdBy: text("created_by"),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    slugIdx: uniqueIndex("tenants_slug_idx").on(table.slug),
    statusIdx: index("tenants_status_idx").on(table.status),
    planTierIdx: index("tenants_plan_tier_idx").on(table.planTier),
    stripeIdx: uniqueIndex("tenants_stripe_idx").on(table.stripeCustomerId),
    parentIdx: index("tenants_parent_idx").on(table.parentTenantId),
    dotIdx: index("tenants_dot_idx").on(table.dotNumber),
  }),
);

/* ------------------------------------------------------------------ */
/*  Areas                                                              */
/* ------------------------------------------------------------------ */

export const areas = pgTable(
  "areas",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    name: text("name").notNull(),
    externalId: text("external_id").notNull(),
    status: text("status").notNull().default("active"),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("areas_tenant_idx").on(table.tenantId),
    tenantSortIdx: index("areas_tenant_sort_idx").on(table.tenantId, table.sortOrder),
    tenantExternalIdx: uniqueIndex("areas_tenant_external_idx").on(table.tenantId, table.externalId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Trucks                                                             */
/* ------------------------------------------------------------------ */

export const trucks = pgTable(
  "trucks",
  {
    // A. Identity
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id").notNull(),
    name: text("name").notNull(),
    truckNumber: text("truck_number").notNull().default(""),

    // B. Real-time operational (updated by dispatcher/worker)
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    speed: doublePrecision("speed").notNull(),
    heading: doublePrecision("heading").notNull(),
    status: text("status").notNull(),
    currentTicketId: text("current_ticket_id"),
    drumLoadedYd: doublePrecision("drum_loaded_yd").notNull(),
    drumTimeMin: doublePrecision("drum_time_min").notNull(),
    driverId: text("driver_id"),
    driverHoursRemaining: doublePrecision("driver_hours_remaining").notNull(),
    lastGpsUpdate: timestamp("last_gps_update", { withTimezone: true, mode: "date" }).notNull(),
    lastDispatchUpdate: timestamp("last_dispatch_update", { withTimezone: true, mode: "date" }).notNull(),

    // C. Vehicle Identity & Registration (config)
    vin: text("vin"),
    licensePlate: text("license_plate"),
    licensePlateState: text("license_plate_state"),
    registrationExpiry: timestamp("registration_expiry", { withTimezone: true, mode: "date" }),

    // D. Chassis & Drum Specs (config)
    truckType: text("truck_type").notNull().default("rear_discharge"),
    chassisMake: text("chassis_make"),
    chassisModel: text("chassis_model"),
    chassisYear: integer("chassis_year"),
    drumCapacityYd: doublePrecision("drum_capacity_yd").notNull().default(10),
    axleCount: integer("axle_count"),
    gvwrLbs: integer("gvwr_lbs"),
    tareLbs: integer("tare_lbs"),
    transmissionType: text("transmission_type"),
    fuelType: text("fuel_type"),

    // E. Assignment (config)
    homePlantId: text("home_plant_id").notNull(),
    assignmentType: text("assignment_type").notNull().default("dedicated"),
    currentPlantId: text("current_plant_id"),
    ownershipType: text("ownership_type").notNull().default("owned"),

    // F. Telematics (config)
    gpsDeviceId: text("gps_device_id"),
    gpsProvider: text("gps_provider"),
    eldDeviceId: text("eld_device_id"),

    // G. Maintenance & Compliance (config)
    dotInspectionExpiry: timestamp("dot_inspection_expiry", { withTimezone: true, mode: "date" }),
    insuranceExpiry: timestamp("insurance_expiry", { withTimezone: true, mode: "date" }),
    insuranceCarrier: text("insurance_carrier"),
    lastPreventiveMaintenanceDate: timestamp("last_preventive_maintenance_date", { withTimezone: true, mode: "date" }),
    nextPreventiveMaintenanceMiles: integer("next_preventive_maintenance_miles"),
    odometer: integer("odometer"),
    engineHours: doublePrecision("engine_hours"),

    // H. Financial (config)
    hourlyOperatingCost: doublePrecision("hourly_operating_cost"),

    // I. Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("trucks_tenant_idx").on(table.tenantId),
    truckNumberIdx: uniqueIndex("trucks_tenant_truck_number_idx").on(table.tenantId, table.truckNumber),
    tenantExternalIdx: uniqueIndex("trucks_tenant_external_idx").on(table.tenantId, table.externalId),
    homePlantIdx: index("trucks_home_plant_idx").on(table.homePlantId),
    statusIdx: index("trucks_status_idx").on(table.tenantId, table.status),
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

    // Configuration fields
    areaId: text("area_id").notNull(),
    address: jsonb("address").$type<Address | null>(),
    phone: text("phone"),
    operatingHoursStart: text("operating_hours_start"),
    operatingHoursEnd: text("operating_hours_end"),
    batchLaneCount: integer("batch_lane_count").notNull().default(1),
    maxDailyCapacityYd: doublePrecision("max_daily_capacity_yd"),
    timezone: text("timezone"),
    plantManagerUserId: text("plant_manager_user_id"),

    // Batch panel connectivity
    batchPanelIp: text("batch_panel_ip"),
    batchPanelPort: integer("batch_panel_port"),
    batchPanelProtocol: text("batch_panel_protocol"),
    batchPanelVendor: text("batch_panel_vendor"),
    batchPanelEnabled: boolean("batch_panel_enabled").notNull().default(false),

    // Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("plants_tenant_idx").on(table.tenantId),
    areaIdx: index("plants_area_idx").on(table.areaId),
    tenantAreaIdx: index("plants_tenant_area_idx").on(table.tenantId, table.areaId),
  }),
);

export const workers = pgTable(
  "workers",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    initials: text("initials").notNull().default(""),
    workerType: text("worker_type").notNull().default("driver"),
    status: text("status").notNull().default("active"),

    // Contact
    phone: text("phone"),
    email: text("email"),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactPhone: text("emergency_contact_phone"),

    // License & Compliance (drivers only)
    cdlNumber: text("cdl_number"),
    cdlExpiry: timestamp("cdl_expiry", { withTimezone: true, mode: "date" }),
    medicalCertExpiry: timestamp("medical_cert_expiry", { withTimezone: true, mode: "date" }),

    // Assignment
    homePlantId: text("home_plant_id").notNull(),
    defaultStartTime: text("default_start_time").notNull().default("05:00"),

    // HOS (drivers only)
    hoursDailyLimit: doublePrecision("hours_daily_limit"),
    hoursWeeklyLimit: doublePrecision("hours_weekly_limit"),
    hoursUsedToday: doublePrecision("hours_used_today"),
    hoursUsedThisWeek: doublePrecision("hours_used_this_week"),

    // Pay & Payroll
    payRateType: text("pay_rate_type").notNull().default("hourly"),
    payRate: doublePrecision("pay_rate").notNull().default(0),
    payrollId: text("payroll_id"),
    payrollSystem: text("payroll_system"),

    // Employment
    hireDate: timestamp("hire_date", { withTimezone: true, mode: "date" }),
    certifications: jsonb("certifications").$type<string[]>().notNull().default([]),

    // Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("workers_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("workers_tenant_external_idx").on(table.tenantId, table.externalId),
    homePlantIdx: index("workers_home_plant_idx").on(table.homePlantId),
    typeIdx: index("workers_type_idx").on(table.tenantId, table.workerType),
    statusIdx: index("workers_status_idx").on(table.tenantId, table.status),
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

/* ------------------------------------------------------------------ */
/*  Users                                                              */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    workosUserId: text("workos_user_id"),
    email: text("email").notNull(),
    name: text("name").notNull(),
    avatarUrl: text("avatar_url"),
    status: text("status").notNull().default("active"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    emailIdx: uniqueIndex("users_email_idx").on(table.email),
    workosIdx: uniqueIndex("users_workos_idx").on(table.workosUserId),
    statusIdx: index("users_status_idx").on(table.status),
  }),
);

/* ------------------------------------------------------------------ */
/*  Tenant Memberships                                                 */
/* ------------------------------------------------------------------ */

export const tenantMemberships = pgTable(
  "tenant_memberships",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    userId: text("user_id").notNull(),
    role: text("role").notNull().default("viewer"),
    invitedBy: text("invited_by"),
    invitedAt: timestamp("invited_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true, mode: "date" }),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tenantIdx: index("memberships_tenant_idx").on(table.tenantId),
    userIdx: index("memberships_user_idx").on(table.userId),
    tenantUserIdx: uniqueIndex("memberships_tenant_user_idx").on(table.tenantId, table.userId),
    statusIdx: index("memberships_status_idx").on(table.status),
  }),
);
