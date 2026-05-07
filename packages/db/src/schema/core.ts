import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import type {
  Address,
  DotPrequalification,
  FeatureFlags,
  MixSpecs,
  OperationalDefaults,
  PermissionMap,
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
    externalId: text("external_id"),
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
    externalId: text("external_id"),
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
    externalId: text("external_id"),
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
    externalId: text("external_id"),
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

/* ------------------------------------------------------------------ */
/*  Customers                                                          */
/* ------------------------------------------------------------------ */

export const customers = pgTable(
  "customers",
  {
    // A. Identity
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    dba: text("dba"),
    status: text("status").notNull().default("active"),
    customerType: text("customer_type").notNull(),
    parentCustomerId: text("parent_customer_id"),

    // B. Credit & Billing
    creditStatus: text("credit_status").notNull().default("cod_only"),
    creditLimit: numeric("credit_limit", { precision: 12, scale: 2 }).notNull().default("0"),
    creditUsed: numeric("credit_used", { precision: 12, scale: 2 }).notNull().default("0"),
    paymentTerms: text("payment_terms").notNull().default("cod"),
    overdueAmount: numeric("overdue_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    taxExempt: boolean("tax_exempt").notNull().default(false),
    taxExemptCertNo: text("tax_exempt_cert_no"),
    taxExemptExpiry: timestamp("tax_exempt_expiry", { withTimezone: true, mode: "date" }),
    poRequired: boolean("po_required").notNull().default(false),

    // C. Contact & Address
    billingAddress: jsonb("billing_address").$type<Address | null>(),
    mailingAddress: jsonb("mailing_address").$type<Address | null>(),
    phone: text("phone"),
    email: text("email"),
    website: text("website"),

    // D. Operational
    priorityTier: text("priority_tier").notNull().default("standard"),
    defaultPlantId: text("default_plant_id"),
    salesRepId: text("sales_rep_id"),

    // E. Metrics
    ytdVolumeYd: numeric("ytd_volume_yd", { precision: 12, scale: 2 }).notNull().default("0"),
    lifetimeVolumeYd: numeric("lifetime_volume_yd", { precision: 12, scale: 2 }).notNull().default("0"),
    avgMarginPct: numeric("avg_margin_pct", { precision: 5, scale: 2 }),
    avgSiteWaitMin: numeric("avg_site_wait_min", { precision: 6, scale: 1 }),

    // F. Notes & Metadata
    notes: text("notes"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),

    // G. Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("customers_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("customers_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantCodeIdx: uniqueIndex("customers_tenant_code_idx").on(table.tenantId, table.code),
    statusIdx: index("customers_status_idx").on(table.tenantId, table.status),
    parentIdx: index("customers_parent_idx").on(table.parentCustomerId),
    customerTypeIdx: index("customers_type_idx").on(table.tenantId, table.customerType),
  }),
);

/* ------------------------------------------------------------------ */
/*  Projects (construction projects / sites)                           */
/* ------------------------------------------------------------------ */

export const projects = pgTable(
  "projects",
  {
    // A. Identity
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    customerId: text("customer_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    status: text("status").notNull().default("active"),

    // B. Location
    siteAddress: jsonb("site_address").$type<Address>().notNull(),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    county: text("county"),
    accessNotes: text("access_notes"),
    maxTruckSize: text("max_truck_size"),

    // C. Pour Info
    pourType: text("pour_type"),
    placementMethod: text("placement_method"),
    segment: text("segment"),
    defaultMixId: text("default_mix_id"),
    estimatedVolumeYd: numeric("estimated_volume_yd", { precision: 10, scale: 2 }),
    deliveredVolumeYd: numeric("delivered_volume_yd", { precision: 10, scale: 2 }).notNull().default("0"),

    // D. Scheduling
    startDate: date("start_date", { mode: "string" }),
    estimatedEndDate: date("estimated_end_date", { mode: "string" }),
    preferredDeliveryWindow: text("preferred_delivery_window"),
    loadSpacingMin: integer("load_spacing_min"),

    // E. Commercial
    poNumber: text("po_number"),
    contractId: text("contract_id"),

    // F. Compliance
    isDotJob: boolean("is_dot_job").notNull().default(false),
    isPrevailingWage: boolean("is_prevailing_wage").notNull().default(false),
    isDefaultSpotSales: boolean("is_default_spot_sales").notNull().default(false),

    // G. Operations
    defaultPlantId: text("default_plant_id"),
    travelTimeMin: integer("travel_time_min"),
    siteContactName: text("site_contact_name"),
    siteContactPhone: text("site_contact_phone"),
    salesRepId: text("sales_rep_id"),

    // H. Notes & Metadata
    notes: text("notes"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),

    // I. Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("projects_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("projects_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantCodeIdx: uniqueIndex("projects_tenant_code_idx").on(table.tenantId, table.code),
    customerIdx: index("projects_customer_idx").on(table.tenantId, table.customerId),
    statusIdx: index("projects_status_idx").on(table.tenantId, table.status),
    segmentIdx: index("projects_segment_idx").on(table.tenantId, table.segment),
    defaultSpotSalesIdx: uniqueIndex("projects_default_spot_sales_idx")
      .on(table.tenantId, table.customerId)
      .where(sql`${table.isDefaultSpotSales} = true AND ${table.deletedAt} IS NULL`),
  }),
);

/* ------------------------------------------------------------------ */
/*  Project Lines (committed bid items per project)                    */
/* ------------------------------------------------------------------ */

export const projectLines = pgTable(
  "project_lines",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    projectId: text("project_id").notNull(),
    lineNo: integer("line_no").notNull(),
    lineType: text("line_type").notNull(),
    productId: text("product_id").notNull(),
    committedQty: numeric("committed_qty", { precision: 12, scale: 2 }),
    committedUnit: text("committed_unit").notNull(),
    committedUnitPrice: numeric("committed_unit_price", { precision: 10, scale: 2 }).notNull(),
    deliveredQty: numeric("delivered_qty", { precision: 12, scale: 2 }).notNull().default("0"),
    status: text("status").notNull().default("active"),
    sourcePriceScope: text("source_price_scope"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
    createdBy: text("created_by"),
  },
  (table) => ({
    tenantIdx: index("project_lines_tenant_idx").on(table.tenantId),
    projectIdx: index("project_lines_project_idx").on(table.projectId),
    projectLineNoIdx: uniqueIndex("project_lines_project_lineno_idx").on(table.projectId, table.lineNo),
    tenantProductIdx: index("project_lines_tenant_product_idx").on(table.tenantId, table.productId),
    statusIdx: index("project_lines_status_idx").on(table.tenantId, table.status),
  }),
);

/* ------------------------------------------------------------------ */
/*  Orders                                                             */
/* ------------------------------------------------------------------ */

export const orders = pgTable(
  "orders",
  {
    // A. Identity
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    orderNumber: text("order_number").notNull(),
    businessLine: text("business_line").notNull().default("ready_mix"),
    orderType: text("order_type").notNull().default("standard"),
    status: text("status").notNull().default("draft"),

    // B. Customer, Project & Plant
    customerId: text("customer_id").notNull(),
    projectId: text("project_id").notNull(),
    plantId: text("plant_id").notNull(),

    // C. Quantity
    quantityOrdered: doublePrecision("quantity_ordered").notNull(),
    quantityDelivered: doublePrecision("quantity_delivered").notNull().default(0),
    quantityUnit: text("quantity_unit").notNull().default("yd"),
    loadSize: doublePrecision("load_size"),
    loadSpacingMin: integer("load_spacing_min"),

    // D. Pour (overrides Project defaults)
    pourType: text("pour_type"),
    placementMethod: text("placement_method"),

    // E. Scheduling
    deliveryDate: date("delivery_date", { mode: "string" }).notNull(),
    requestedTime: timestamp("requested_time", { withTimezone: true, mode: "date" }).notNull(),
    priority: text("priority").notNull().default("normal"),

    // F. Site Contact
    siteContactName: text("site_contact_name"),
    siteContactPhone: text("site_contact_phone"),

    // G. Commercial
    poNumber: text("po_number"),
    quoteId: text("quote_id"),
    specialInstructions: text("special_instructions"),

    // H. Lifecycle
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelReason: text("cancel_reason"),
    holdReason: text("hold_reason"),
    releasedAt: timestamp("released_at", { withTimezone: true, mode: "date" }),
    heldAt: timestamp("held_at", { withTimezone: true, mode: "date" }),

    // I. People
    salesRepId: text("sales_rep_id"),
    createdByUserId: text("created_by_user_id"),

    // J. AI-native
    createdBy: text("created_by").notNull().default("manual"),
    copilotReasoning: text("copilot_reasoning"),
    copilotConfidence: doublePrecision("copilot_confidence"),

    // K. Notes & Metadata
    notes: text("notes"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),

    // L. Lifecycle timestamps
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("orders_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("orders_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantOrderNumberIdx: uniqueIndex("orders_tenant_order_number_idx").on(table.tenantId, table.orderNumber),
    statusIdx: index("orders_status_idx").on(table.tenantId, table.status),
    deliveryDateIdx: index("orders_delivery_date_idx").on(table.tenantId, table.deliveryDate),
    customerIdx: index("orders_customer_idx").on(table.tenantId, table.customerId),
    projectIdx: index("orders_project_idx").on(table.tenantId, table.projectId),
    plantIdx: index("orders_plant_idx").on(table.tenantId, table.plantId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Order Lines (per-order dispatch commitments)                       */
/* ------------------------------------------------------------------ */

export const orderLines = pgTable(
  "order_lines",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    orderId: text("order_id").notNull(),
    lineNo: integer("line_no").notNull(),
    lineType: text("line_type").notNull(),                          // 'primary' | 'extra' | 'additive'
    productId: text("product_id").notNull(),
    projectLineId: text("project_line_id").notNull(),
    orderQty: numeric("order_qty", { precision: 12, scale: 2 }),
    unit: text("unit").notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    deliveredQty: numeric("delivered_qty", { precision: 12, scale: 2 }).notNull().default("0"),
    status: text("status").notNull().default("active"),             // 'active' | 'fulfilled' | 'cancelled'
    parentOrderLineId: text("parent_order_line_id"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
    createdBy: text("created_by"),
  },
  (table) => ({
    tenantIdx: index("order_lines_tenant_idx").on(table.tenantId),
    orderIdx: index("order_lines_order_idx").on(table.orderId),
    orderLineNoIdx: uniqueIndex("order_lines_order_lineno_idx").on(table.orderId, table.lineNo),
    tenantProductIdx: index("order_lines_tenant_product_idx").on(table.tenantId, table.productId),
    statusIdx: index("order_lines_status_idx").on(table.tenantId, table.status),
    projectLineIdx: index("order_lines_project_line_idx").on(table.projectLineId),
    parentIdx: index("order_lines_parent_idx")
      .on(table.parentOrderLineId)
      .where(sql`${table.parentOrderLineId} IS NOT NULL`),
  }),
);

/* ------------------------------------------------------------------ */
/*  Tickets                                                            */
/* ------------------------------------------------------------------ */

export const tickets = pgTable(
  "tickets",
  {
    // A. Identity
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    ticketNumber: text("ticket_number").notNull().default(""),

    // B. Relationships
    orderId: text("order_id").notNull(),
    customerId: text("customer_id").notNull(),
    projectId: text("project_id"),
    plantId: text("plant_id").notNull(),
    truckId: text("truck_id"),
    driverId: text("driver_id"),
    mixId: text("mix_id").notNull(),
    plantMixId: text("plant_mix_id"),

    // C. Load info
    loadNumber: integer("load_number"),
    totalLoads: integer("total_loads"),
    quantityYd: doublePrecision("quantity_yd").notNull(),
    quantityOrdered: doublePrecision("quantity_ordered"),
    quantityBatched: doublePrecision("quantity_batched"),
    quantityDischarged: doublePrecision("quantity_discharged"),
    quantityReturned: doublePrecision("quantity_returned"),
    fulfilledQuantityYd: doublePrecision("fulfilled_quantity_yd"),
    cumulativeDelivered: doublePrecision("cumulative_delivered"),
    quantityUnit: text("quantity_unit").notNull().default("yd"),

    // D. Status
    status: text("status").notNull(),
    billingStatus: text("billing_status").notNull().default("unbilled"),

    // D2. V1 exception fields
    outcomeType: text("outcome_type"),
    responsibility: text("responsibility"),
    outcomeAt: timestamp("outcome_at", { withTimezone: true, mode: "date" }),
    outcomeReason: text("outcome_reason"),
    outcomeNotes: text("outcome_notes"),
    outcomeBy: text("outcome_by"),

    // E. Lifecycle timestamps
    scheduledTime: timestamp("scheduled_time", { withTimezone: true, mode: "date" }).notNull(),
    assignedTime: timestamp("assigned_time", { withTimezone: true, mode: "date" }),
    batchStartTime: timestamp("batch_start_time", { withTimezone: true, mode: "date" }),
    batchEndTime: timestamp("batch_end_time", { withTimezone: true, mode: "date" }),
    waterAddedTime: timestamp("water_added_time", { withTimezone: true, mode: "date" }),
    departPlantTime: timestamp("depart_plant_time", { withTimezone: true, mode: "date" }),
    arriveAtSiteTime: timestamp("arrive_at_site_time", { withTimezone: true, mode: "date" }),
    startPourTime: timestamp("start_pour_time", { withTimezone: true, mode: "date" }),
    endPourTime: timestamp("end_pour_time", { withTimezone: true, mode: "date" }),
    departSiteTime: timestamp("depart_site_time", { withTimezone: true, mode: "date" }),
    returnPlantTime: timestamp("return_plant_time", { withTimezone: true, mode: "date" }),

    // F. Batch data
    actualWeights: jsonb("actual_weights").$type<Record<string, number> | null>(),
    targetWeights: jsonb("target_weights").$type<Record<string, number> | null>(),
    waterTotal: doublePrecision("water_total"),
    waterWithheld: doublePrecision("water_withheld"),
    maxWaterAllowedAtSite: doublePrecision("max_water_allowed_at_site"),
    waterAddedAtSite: doublePrecision("water_added_at_site"),

    // G. QC
    slump: doublePrecision("slump"),
    airContent: doublePrecision("air_content"),
    concreteTemperature: doublePrecision("concrete_temperature"),
    ambientTemperature: doublePrecision("ambient_temperature"),
    unitWeight: doublePrecision("unit_weight"),

    // H. ASTM C94 compliance
    timeLimitForDischarge: integer("time_limit_for_discharge"),
    dischargeTimeExceeded: boolean("discharge_time_exceeded").notNull().default(false),

    // I. Asphalt-specific
    grossWeightLbs: doublePrecision("gross_weight_lbs"),
    tareWeightLbs: doublePrecision("tare_weight_lbs"),
    netWeightLbs: doublePrecision("net_weight_lbs"),
    hmaTemperatureF: doublePrecision("hma_temperature_f"),
    acContentPct: doublePrecision("ac_content_pct"),

    // J. Return tracking
    returnReason: text("return_reason"),
    returnNotes: text("return_notes"),
    returnDisposition: text("return_disposition"),

    // M. Void
    voidedAt: timestamp("voided_at", { withTimezone: true, mode: "date" }),
    voidedBy: text("voided_by"),
    voidReason: text("void_reason"),

    // N. Proof of delivery
    customerSignature: text("customer_signature"),
    signedByName: text("signed_by_name"),
    signedAt: timestamp("signed_at", { withTimezone: true, mode: "date" }),

    // O. Wait & fees
    waitTimeMin: integer("wait_time_min"),
    isShortLoad: boolean("is_short_load").notNull().default(false),
    isOvertime: boolean("is_overtime").notNull().default(false),
    shortLoadFee: numeric("short_load_fee", { precision: 10, scale: 2 }),
    waitTimeFee: numeric("wait_time_fee", { precision: 10, scale: 2 }),
    overtimeSurcharge: numeric("overtime_surcharge", { precision: 10, scale: 2 }),

    // P. AI-native
    createdBy: text("created_by").notNull(),
    copilotReasoning: text("copilot_reasoning"),
    copilotConfidence: doublePrecision("copilot_confidence"),
    dispatcherOverride: boolean("dispatcher_override").notNull(),
    overrideDetails: text("override_details"),
    predictedEtaToSite: integer("predicted_eta_to_site"),
    predictedDrumTime: integer("predicted_drum_time"),
    predictedWaitAtSite: integer("predicted_wait_at_site"),
    predictedRoundTrip: integer("predicted_round_trip"),

    // Q. Notes
    notes: text("notes"),

    // R. Lifecycle
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("tickets_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("tickets_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantTicketNumberIdx: uniqueIndex("tickets_tenant_ticket_number_idx").on(table.tenantId, table.ticketNumber),
    tenantScheduleIdx: index("tickets_tenant_schedule_idx").on(table.tenantId, table.scheduledTime),
    orderIdx: index("tickets_order_idx").on(table.tenantId, table.orderId),
    statusIdx: index("tickets_status_idx").on(table.tenantId, table.status),
    billingStatusIdx: index("tickets_billing_status_idx").on(table.tenantId, table.billingStatus),
    outcomeTypeIdx: index("tickets_outcome_type_idx").on(table.tenantId, table.outcomeType),
    responsibilityIdx: index("tickets_responsibility_idx").on(table.tenantId, table.responsibility),
    driverIdx: index("tickets_driver_idx").on(table.tenantId, table.driverId),
    customerIdx: index("tickets_customer_idx").on(table.tenantId, table.customerId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Ticket Lines (per-ticket product fulfillment)                      */
/* ------------------------------------------------------------------ */

export const ticketLines = pgTable(
  "ticket_lines",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    ticketId: text("ticket_id").notNull(),
    lineNo: integer("line_no").notNull(),
    lineType: text("line_type").notNull(),                         // 'primary' | 'additive' | 'extra'
    orderLineId: text("order_line_id"),
    projectLineId: text("project_line_id"),
    productId: text("product_id").notNull(),
    productCodeSnapshot: text("product_code_snapshot"),
    productNameSnapshot: text("product_name_snapshot"),
    plannedQty: numeric("planned_qty", { precision: 12, scale: 2 }),
    shippedQty: numeric("shipped_qty", { precision: 12, scale: 2 }),
    dischargedQty: numeric("discharged_qty", { precision: 12, scale: 2 }),
    returnedQty: numeric("returned_qty", { precision: 12, scale: 2 }),
    billableQty: numeric("billable_qty", { precision: 12, scale: 2 }),
    unit: text("unit").notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }),
    amount: numeric("amount", { precision: 12, scale: 2 }),
    source: text("source").notNull().default("order_line"),         // 'order_line' | 'auto_applied' | 'manual' | 'adapter' | 'batch_import'
    waived: boolean("waived").notNull().default(false),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("ticket_lines_tenant_idx").on(table.tenantId),
    ticketIdx: index("ticket_lines_ticket_idx").on(table.ticketId),
    ticketLineNoIdx: uniqueIndex("ticket_lines_ticket_lineno_idx").on(table.ticketId, table.lineNo),
    tenantProductIdx: index("ticket_lines_tenant_product_idx").on(table.tenantId, table.productId),
    orderLineIdx: index("ticket_lines_order_line_idx")
      .on(table.orderLineId)
      .where(sql`${table.orderLineId} IS NOT NULL`),
    projectLineIdx: index("ticket_lines_project_line_idx")
      .on(table.projectLineId)
      .where(sql`${table.projectLineId} IS NOT NULL`),
    lineTypeIdx: index("ticket_lines_line_type_idx").on(table.tenantId, table.lineType),
  }),
);

/* ------------------------------------------------------------------ */
/*  Ticket Extras (surcharges/fees applied to a ticket)                */
/* ------------------------------------------------------------------ */

export const ticketExtras = pgTable(
  "ticket_extras",
  {
    id: text("id").primaryKey(),
    ticketId: text("ticket_id").notNull(),
    extraId: text("extra_id").notNull(),
    quantity: doublePrecision("quantity").notNull().default(1),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    waived: boolean("waived").notNull().default(false),
    waivedBy: text("waived_by"),
    notes: text("notes"),
  },
  (table) => ({
    ticketIdx: index("ticket_extras_ticket_idx").on(table.ticketId),
    extraIdx: index("ticket_extras_extra_idx").on(table.extraId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Ticket Additives (additives applied to a ticket)                   */
/* ------------------------------------------------------------------ */

export const ticketAdditives = pgTable(
  "ticket_additives",
  {
    id: text("id").primaryKey(),
    ticketId: text("ticket_id").notNull(),
    additiveId: text("additive_id").notNull(),
    dosage: doublePrecision("dosage").notNull(),
    dosageUom: text("dosage_uom").notNull(),
    notes: text("notes"),
  },
  (table) => ({
    ticketIdx: index("ticket_additives_ticket_idx").on(table.ticketId),
    additiveIdx: index("ticket_additives_additive_idx").on(table.additiveId),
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
    platformRole: text("platform_role").notNull().default("member"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    emailIdx: uniqueIndex("users_email_idx").on(table.email),
    workosIdx: uniqueIndex("users_workos_idx").on(table.workosUserId),
    statusIdx: index("users_status_idx").on(table.status),
    platformRoleIdx: index("users_platform_role_idx").on(table.platformRole),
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

/* ------------------------------------------------------------------ */
/*  Roles (RBAC)                                                       */
/* ------------------------------------------------------------------ */

export const roles = pgTable(
  "roles",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    isSystem: boolean("is_system").notNull().default(false),
    permissions: jsonb("permissions").$type<PermissionMap>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantSlugIdx: uniqueIndex("roles_tenant_slug_idx").on(table.tenantId, table.slug),
    tenantIdx: index("roles_tenant_idx").on(table.tenantId),
    isSystemIdx: index("roles_is_system_idx").on(table.tenantId, table.isSystem),
  }),
);

/* ------------------------------------------------------------------ */
/*  User Roles (many-to-many)                                          */
/* ------------------------------------------------------------------ */

export const userRoles = pgTable(
  "user_roles",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    membershipId: text("membership_id").notNull(),
    roleId: text("role_id").notNull(),
    assignedBy: text("assigned_by"),
    assignedAt: timestamp("assigned_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userRoleIdx: uniqueIndex("user_roles_user_role_idx").on(table.userId, table.roleId),
    userIdx: index("user_roles_user_idx").on(table.userId),
    membershipRoleIdx: uniqueIndex("user_roles_membership_role_idx").on(table.membershipId, table.roleId),
    membershipIdx: index("user_roles_membership_idx").on(table.membershipId),
    roleIdx: index("user_roles_role_idx").on(table.roleId),
  }),
);

/* ------------------------------------------------------------------ */
/*  User Plant Scope                                                   */
/* ------------------------------------------------------------------ */

export const userPlantScope = pgTable(
  "user_plant_scope",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    membershipId: text("membership_id").notNull(),
    plantId: text("plant_id").notNull(),
    assignedBy: text("assigned_by"),
    assignedAt: timestamp("assigned_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userPlantIdx: uniqueIndex("user_plant_scope_user_plant_idx").on(table.userId, table.plantId),
    userIdx: index("user_plant_scope_user_idx").on(table.userId),
    membershipPlantIdx: uniqueIndex("user_plant_scope_membership_plant_idx").on(table.membershipId, table.plantId),
    membershipIdx: index("user_plant_scope_membership_idx").on(table.membershipId),
    plantIdx: index("user_plant_scope_plant_idx").on(table.plantId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Audit Log (append-only, immutable)                                 */
/* ------------------------------------------------------------------ */

export const auditLog = pgTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    userId: text("user_id").notNull(),
    resource: text("resource").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tenantTimeIdx: index("audit_log_tenant_time_idx").on(table.tenantId, table.createdAt),
    userTimeIdx: index("audit_log_user_time_idx").on(table.userId, table.createdAt),
    resourceIdx: index("audit_log_resource_idx").on(table.tenantId, table.resource, table.createdAt),
    entityIdx: index("audit_log_entity_idx").on(table.tenantId, table.entityType, table.entityId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Materials                                                          */
/* ------------------------------------------------------------------ */

export const materials = pgTable(
  "materials",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    materialType: text("material_type").notNull(),
    subType: text("sub_type"),
    batchUom: text("batch_uom").notNull(),
    inventoryUom: text("inventory_uom").notNull(),
    dosageUom: text("dosage_uom").notNull(),
    purchaseUom: text("purchase_uom").notNull(),
    batchToInventoryFactor: numeric("batch_to_inventory_factor", { precision: 12, scale: 8 }),
    properties: jsonb("properties"),
    status: text("status").notNull().default("active"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("materials_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("materials_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantCodeIdx: uniqueIndex("materials_tenant_code_idx").on(table.tenantId, table.code),
    typeIdx: index("materials_type_idx").on(table.tenantId, table.materialType),
  }),
);

/* ------------------------------------------------------------------ */
/*  Plant Materials (plant-specific source, cost, inventory)           */
/* ------------------------------------------------------------------ */

export const plantMaterials = pgTable(
  "plant_materials",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    plantId: text("plant_id").notNull(),
    materialId: text("material_id").notNull(),
    supplier: text("supplier"),
    source: text("source"),
    costPerUnit: numeric("cost_per_unit", { precision: 10, scale: 4 }).notNull(),
    storageLocation: text("storage_location"),
    capacity: numeric("capacity", { precision: 10, scale: 2 }),
    currentLevel: numeric("current_level", { precision: 10, scale: 2 }),
    reorderPoint: numeric("reorder_point", { precision: 10, scale: 2 }),
    specificGravity: numeric("specific_gravity", { precision: 6, scale: 4 }),
    absorptionPct: numeric("absorption_pct", { precision: 5, scale: 3 }),
    currentMoisturePct: numeric("current_moisture_pct", { precision: 5, scale: 3 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tenantIdx: index("plant_materials_tenant_idx").on(table.tenantId),
    plantIdx: index("plant_materials_plant_idx").on(table.plantId),
    plantMaterialIdx: uniqueIndex("plant_materials_plant_material_idx").on(table.plantId, table.materialId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Mixes (customer-facing product catalog)                            */
/* ------------------------------------------------------------------ */

export const mixes = pgTable(
  "mixes",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    businessLine: text("business_line").notNull().default("ready_mix"),
    status: text("status").notNull().default("active"),
    specs: jsonb("specs").$type<MixSpecs>().notNull(),
    specType: text("spec_type").notNull().default("performance"),
    dotSpec: text("dot_spec"),
    category: text("category"),
    tags: text("tags").array().notNull().default([]),
    specialInstructions: text("special_instructions"),
    listPricePerUnit: numeric("list_price_per_unit", { precision: 10, scale: 2 }),
    unitOfMeasure: text("unit_of_measure").notNull().default("yd"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("mixes_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("mixes_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantCodeIdx: uniqueIndex("mixes_tenant_code_idx").on(table.tenantId, table.code),
    businessLineIdx: index("mixes_business_line_idx").on(table.tenantId, table.businessLine),
    statusIdx: index("mixes_status_idx").on(table.tenantId, table.status),
  }),
);

/* ------------------------------------------------------------------ */
/*  Plant Mixes (plant-specific recipe headers)                        */
/* ------------------------------------------------------------------ */

export const plantMixes = pgTable(
  "plant_mixes",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    plantId: text("plant_id").notNull().references(() => plants.id),
    mixId: text("mix_id").notNull().references(() => mixes.id),
    plantMixCode: text("plant_mix_code").notNull(),
    materialCostPerUnit: numeric("material_cost_per_unit", { precision: 10, scale: 2 }),
    plantPricePerUnit: numeric("plant_price_per_unit", { precision: 10, scale: 2 }),
    available: boolean("available").notNull().default(true),
    seasonal: boolean("seasonal").notNull().default(false),
    seasonStart: text("season_start"),
    seasonEnd: text("season_end"),
    dotApproved: boolean("dot_approved").notNull().default(false),
    dotJmfNumber: text("dot_jmf_number"),
    dotApprovalExpiry: date("dot_approval_expiry", { mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    tenantIdx: index("plant_mixes_tenant_idx").on(table.tenantId),
    plantIdx: index("plant_mixes_plant_idx").on(table.plantId),
    mixIdx: index("plant_mixes_mix_idx").on(table.mixId),
    plantMixIdx: uniqueIndex("plant_mixes_plant_mix_idx").on(table.plantId, table.mixId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Plant Mix Materials (recipe line items)                            */
/* ------------------------------------------------------------------ */

export const plantMixMaterials = pgTable(
  "plant_mix_materials",
  {
    id: text("id").primaryKey(),
    plantMixId: text("plant_mix_id").notNull().references(() => plantMixes.id, { onDelete: "cascade" }),
    plantMaterialId: text("plant_material_id").notNull().references(() => plantMaterials.id),
    quantityPerUnit: numeric("quantity_per_unit", { precision: 10, scale: 4 }).notNull(),
    quantityUom: text("quantity_uom").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    notes: text("notes"),
  },
  (table) => ({
    plantMixIdx: index("plant_mix_materials_plant_mix_idx").on(table.plantMixId),
    plantMaterialIdx: index("plant_mix_materials_plant_material_idx").on(table.plantMaterialId),
    plantMixMaterialIdx: uniqueIndex("plant_mix_materials_plant_mix_material_idx").on(table.plantMixId, table.plantMaterialId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Extras (surcharges, fees, services)                                */
/* ------------------------------------------------------------------ */

export const extras = pgTable(
  "extras",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    extraType: text("extra_type").notNull(),
    scope: text("scope").notNull().default("order"),                // 'order' (fee) | 'load' (physical)
    status: text("status").notNull().default("active"),
    calcMethod: text("calc_method").notNull(),
    calcRate: numeric("calc_rate", { precision: 10, scale: 4 }).notNull(),
    calcThreshold: numeric("calc_threshold", { precision: 10, scale: 2 }),
    trigger: text("trigger").notNull(),
    appliesOnDays: integer("applies_on_days").array(),
    appliesAfterHour: integer("applies_after_hour"),
    appliesBeforeHour: integer("applies_before_hour"),
    waivable: boolean("waivable").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("extras_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("extras_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantCodeIdx: uniqueIndex("extras_tenant_code_idx").on(table.tenantId, table.code),
    typeIdx: index("extras_type_idx").on(table.tenantId, table.extraType),
    tenantScopeIdx: index("extras_tenant_scope_idx").on(table.tenantId, table.scope),
  }),
);

/* ------------------------------------------------------------------ */
/*  Additives (customer-facing mix modifiers)                          */
/* ------------------------------------------------------------------ */

export const additives = pgTable(
  "additives",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    externalId: text("external_id"),
    code: text("code").notNull(),
    name: text("name").notNull(),
    status: text("status").notNull().default("active"),
    defaultMaterialId: text("default_material_id"),
    defaultDosage: text("default_dosage"),
    unitOfMeasure: text("unit_of_measure").notNull(),
    pricePerUnit: numeric("price_per_unit", { precision: 10, scale: 2 }).notNull(),
    compatibleMixIds: text("compatible_mix_ids").array(),
    affectsDrumTime: boolean("affects_drum_time").notNull().default(false),
    drumTimeAdjustMin: integer("drum_time_adjust_min"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("additives_tenant_idx").on(table.tenantId),
    tenantExternalIdx: uniqueIndex("additives_tenant_external_idx").on(table.tenantId, table.externalId),
    tenantCodeIdx: uniqueIndex("additives_tenant_code_idx").on(table.tenantId, table.code),
    materialIdx: index("additives_material_idx").on(table.defaultMaterialId),
  }),
);

/* ------------------------------------------------------------------ */
/*  Prices (unified multi-scope pricing table)                         */
/* ------------------------------------------------------------------ */

export const prices = pgTable(
  "prices",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id").notNull(),
    productType: text("product_type").notNull(),
    productId: text("product_id").notNull(),
    scope: text("scope").notNull(),
    scopeId: text("scope_id"),
    pricePerUnit: numeric("price_per_unit", { precision: 10, scale: 2 }),
    calcRate: numeric("calc_rate", { precision: 10, scale: 4 }),
    calcMethod: text("calc_method"),
    calcThreshold: numeric("calc_threshold", { precision: 10, scale: 2 }),
    waived: boolean("waived").notNull().default(false),
    minQuantity: numeric("min_quantity", { precision: 10, scale: 2 }),
    effectiveFrom: date("effective_from", { mode: "date" }).notNull(),
    effectiveTo: date("effective_to", { mode: "date" }),
    status: text("status").notNull().default("draft"),
    notes: text("notes"),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  },
  (table) => ({
    tenantIdx: index("prices_tenant_idx").on(table.tenantId),
    tenantProductIdx: index("prices_tenant_product_idx").on(table.tenantId, table.productType, table.productId),
    tenantScopeIdx: index("prices_tenant_scope_idx").on(table.tenantId, table.scope, table.scopeId),
    effectiveIdx: index("prices_effective_idx").on(table.tenantId, table.effectiveFrom, table.effectiveTo),
  }),
);

/* ------------------------------------------------------------------ */
/*  Sequences — tenant-scoped counters for human-readable numbers      */
/* ------------------------------------------------------------------ */

export const sequences = pgTable(
  "sequences",
  {
    tenantId: text("tenant_id").notNull(),
    sequenceName: text("sequence_name").notNull(),
    currentValue: integer("current_value").notNull().default(0),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.tenantId, table.sequenceName] }),
  }),
);
