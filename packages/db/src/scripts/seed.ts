import "dotenv/config";

import { createDemoDispatchScenario, defaultRulesEngine } from "@dcop/copilot";
import { DateTime } from "luxon";

import { PRESET_ROLES } from "@dcop/shared";

import { closeDatabaseClients, createDatabaseClients, requireDatabase, type DatabaseClients } from "../client";
import {
  areas,
  copilotSuggestions,
  demandTemplateDays,
  demandTemplates,
  plantStaffingDemands,
  plants,
  roles,
  scheduleAssignments,
  shiftTemplateDays,
  shiftTemplateWorkers,
  shiftTemplates,
  tenantMemberships,
  tenants,
  tickets,
  trucks,
  userRoles,
  users,
  workers,
  materials,
  plantMaterials,
  mixes,
  plantMixes,
  plantMixMaterials,
  additives,
  extras,
  prices,
} from "../schema";

const DEMO_TENANT_TIMEZONE = "America/Chicago";

function buildWeekDates(date: string) {
  const base = DateTime.fromISO(date, { zone: DEMO_TENANT_TIMEZONE });
  const monday = base.minus({ days: base.weekday - 1 });
  return Array.from({ length: 7 }, (_, index) => monday.plus({ days: index }).toFormat("yyyy-MM-dd"));
}

async function seedDemoTenant(clients: DatabaseClients, now = new Date()) {
  const db = requireDatabase(clients);
  const scenario = createDemoDispatchScenario(now);
  const suggestions = defaultRulesEngine.evaluate(scenario);
  const today = DateTime.fromJSDate(now, { zone: DEMO_TENANT_TIMEZONE }).toFormat("yyyy-MM-dd");
  const weekDates = buildWeekDates(today);
  const templateId = "stpl_demo_weekday_north";
  const templateDayIds = ["stpd_demo_1", "stpd_demo_2", "stpd_demo_3", "stpd_demo_4", "stpd_demo_5"];
  const templateWorkerIds = ["stwm_demo_1", "stwm_demo_2", "stwm_demo_3"];
  const demandTemplateId = "dtpl_demo_standard_week";
  const demandTemplateDayIds = [
    "dtpd_demo_1",
    "dtpd_demo_2",
    "dtpd_demo_3",
    "dtpd_demo_4",
    "dtpd_demo_5",
    "dtpd_demo_6",
    "dtpd_demo_7",
  ];

  const demoWorkers = [
    {
      id: "driver-12",
      tenantId: scenario.tenantId,
      externalId: "DRV-12",
      firstName: "Carlos",
      lastName: "Rivera",
      initials: "C.R.",
      workerType: "driver" as const,
      status: "active" as const,
      phone: "312-555-0172",
      email: "driver12@demo.dcop.dev",
      emergencyContactName: null,
      emergencyContactPhone: null,
      cdlNumber: "D-12001",
      cdlExpiry: new Date("2027-04-01T00:00:00.000Z"),
      medicalCertExpiry: new Date("2026-10-01T00:00:00.000Z"),
      homePlantId: "plant-north",
      defaultStartTime: "05:00",
      hoursDailyLimit: 14,
      hoursWeeklyLimit: 70,
      hoursUsedToday: 5.5,
      hoursUsedThisWeek: 31,
      payRateType: "hourly" as const,
      payRate: 0,
      payrollId: null,
      payrollSystem: null,
      hireDate: new Date("2024-04-01T00:00:00.000Z"),
      certifications: ["cdl_a"],
    },
    {
      id: "wkr_demo_002",
      tenantId: scenario.tenantId,
      externalId: "DRV-22",
      firstName: "Maya",
      lastName: "Lopez",
      initials: "M.L.",
      workerType: "driver" as const,
      status: "active" as const,
      phone: "312-555-0181",
      email: "maya.lopez@demo.dcop.dev",
      emergencyContactName: null,
      emergencyContactPhone: null,
      cdlNumber: "D-22001",
      cdlExpiry: new Date("2027-07-01T00:00:00.000Z"),
      medicalCertExpiry: new Date("2026-11-01T00:00:00.000Z"),
      homePlantId: "plant-north",
      defaultStartTime: "05:30",
      hoursDailyLimit: 14,
      hoursWeeklyLimit: 70,
      hoursUsedToday: 4,
      hoursUsedThisWeek: 28,
      payRateType: "hourly" as const,
      payRate: 0,
      payrollId: null,
      payrollSystem: null,
      hireDate: new Date("2024-06-15T00:00:00.000Z"),
      certifications: ["cdl_a"],
    },
    {
      id: "wkr_demo_003",
      tenantId: scenario.tenantId,
      externalId: "DRV-31",
      firstName: "Nina",
      lastName: "Patel",
      initials: "N.P.",
      workerType: "driver" as const,
      status: "active" as const,
      phone: "312-555-0189",
      email: "nina.patel@demo.dcop.dev",
      emergencyContactName: null,
      emergencyContactPhone: null,
      cdlNumber: "D-31001",
      cdlExpiry: new Date("2027-09-01T00:00:00.000Z"),
      medicalCertExpiry: new Date("2026-12-15T00:00:00.000Z"),
      homePlantId: "plant-north",
      defaultStartTime: "06:00",
      hoursDailyLimit: 14,
      hoursWeeklyLimit: 70,
      hoursUsedToday: 0,
      hoursUsedThisWeek: 18,
      payRateType: "hourly" as const,
      payRate: 0,
      payrollId: null,
      payrollSystem: null,
      hireDate: new Date("2025-01-10T00:00:00.000Z"),
      certifications: ["cdl_b"],
    },
    {
      id: "wkr_demo_004",
      tenantId: scenario.tenantId,
      externalId: "DRV-44",
      firstName: "Owen",
      lastName: "Clark",
      initials: "O.C.",
      workerType: "driver" as const,
      status: "active" as const,
      phone: "312-555-0195",
      email: "owen.clark@demo.dcop.dev",
      emergencyContactName: null,
      emergencyContactPhone: null,
      cdlNumber: "D-44001",
      cdlExpiry: new Date("2027-03-01T00:00:00.000Z"),
      medicalCertExpiry: new Date("2026-09-01T00:00:00.000Z"),
      homePlantId: "plant-north",
      defaultStartTime: "05:00",
      hoursDailyLimit: 14,
      hoursWeeklyLimit: 70,
      hoursUsedToday: 0,
      hoursUsedThisWeek: 12,
      payRateType: "hourly" as const,
      payRate: 0,
      payrollId: null,
      payrollSystem: null,
      hireDate: new Date("2025-02-05T00:00:00.000Z"),
      certifications: ["cdl_a"],
    },
  ];

  const demoDemands = weekDates.map((date, index) => ({
    id: `psd_demo_${index + 1}`,
    tenantId: scenario.tenantId,
    plantId: "plant-north",
    date,
    workerType: "driver" as const,
    workersNeeded: index === 6 ? 1 : index === 5 ? 2 : 3,
    source: "manual" as const,
    notes: null,
    createdByUserId: "usr_demo_dispatch_001",
  }));

  const demoAssignments = weekDates.flatMap((date, index) => {
    const isSunday = index === 6;
    const isSaturday = index === 5;
    const isToday = date === today;

    return [
      {
        id: `asgn_demo_${index + 1}_1`,
        tenantId: scenario.tenantId,
        workerId: "driver-12",
        date,
        isOff: false,
        offReason: null,
        startTime: isSunday ? "06:00" : "05:00",
        endTime: "15:00",
        deadheadPlantId: "plant-north",
        assignedPlantId: "plant-north",
        reportPlantId: null,
        truckId: scenario.trucks[0].id,
        status: "scheduled" as const,
        source: "template" as const,
        shiftTemplateId: templateId,
        notes: null,
        createdByUserId: "usr_demo_dispatch_001",
        confirmedAt: null,
      },
      {
        id: `asgn_demo_${index + 1}_2`,
        tenantId: scenario.tenantId,
        workerId: "wkr_demo_002",
        date,
        isOff: isSaturday || isSunday,
        offReason: isSaturday || isSunday ? "rest_day" : null,
        startTime: isSaturday || isSunday ? null : "05:30",
        endTime: isSaturday || isSunday ? null : "15:30",
        deadheadPlantId: isSaturday || isSunday ? null : "plant-north",
        assignedPlantId: isSaturday || isSunday ? null : "plant-north",
        reportPlantId: null,
        truckId: null,
        status: "scheduled" as const,
        source: isSaturday || isSunday ? "manual" as const : "template" as const,
        shiftTemplateId: isSaturday || isSunday ? null : templateId,
        notes: null,
        createdByUserId: "usr_demo_dispatch_001",
        confirmedAt: null,
      },
      {
        id: `asgn_demo_${index + 1}_3`,
        tenantId: scenario.tenantId,
        workerId: "wkr_demo_003",
        date,
        isOff: isToday || isSaturday || isSunday,
        offReason: isToday ? "pto" : isSaturday || isSunday ? "rest_day" : null,
        startTime: isToday || isSaturday || isSunday ? null : "06:00",
        endTime: isToday || isSaturday || isSunday ? null : "16:00",
        deadheadPlantId: isToday || isSaturday || isSunday ? null : "plant-north",
        assignedPlantId: isToday || isSaturday || isSunday ? null : "plant-north",
        reportPlantId: null,
        truckId: null,
        status: "scheduled" as const,
        source: isToday ? "manual" as const : isSaturday || isSunday ? "manual" as const : "template" as const,
        shiftTemplateId: isToday || isSaturday || isSunday ? null : templateId,
        notes: isToday ? "Approved PTO" : null,
        createdByUserId: "usr_demo_dispatch_001",
        confirmedAt: null,
      },
    ];
  });

  await db.delete(scheduleAssignments);
  await db.delete(plantStaffingDemands);
  await db.delete(demandTemplateDays);
  await db.delete(demandTemplates);
  await db.delete(shiftTemplateWorkers);
  await db.delete(shiftTemplateDays);
  await db.delete(shiftTemplates);
  await db.delete(copilotSuggestions);
  await db.delete(tickets);
  await db.delete(trucks);
  await db.delete(workers);
  await db.delete(prices);
  await db.delete(plantMixMaterials);
  await db.delete(plantMixes);
  await db.delete(plantMaterials);
  await db.delete(additives);
  await db.delete(extras);
  await db.delete(mixes);
  await db.delete(materials);
  await db.delete(plants);
  await db.delete(areas);
  await db.delete(userRoles);
  await db.delete(roles);
  await db.delete(tenantMemberships);
  await db.delete(users);
  await db.delete(tenants);

  await db.insert(tenants).values({
    // A. Identity
    id: scenario.tenantId,
    slug: scenario.tenantId,
    name: "Chicago Central Ready-Mix",
    legalName: "Demo Ready-Mix LLC",
    brandColor: "#1E40AF",

    // B. Business Profile
    companyType: "producer",
    businessLines: ["ready_mix"],
    primaryEmail: "dispatch@demo.dcop.dev",
    billingEmail: "accounting@demo.dcop.dev",
    phone: "312-555-0100",
    website: "https://demo.dcop.dev",
    address: { street: "1200 W Harrison St", city: "Chicago", state: "IL", zip: "60607", country: "US" },

    // C. Industry
    dotNumber: "1234567",
    taxId: "36-1234567",
    naicsCode: "327320",
    nrmcaMemberId: "NRM-2024-1234",
    certifications: [
      { type: "nrmca_plant" as const, id: "CERT-P-2024", expiresAt: new Date("2026-12-31") },
      { type: "nrmca_quality" as const, id: "CERT-Q-2024", expiresAt: new Date("2027-06-30") },
    ],
    stateContractorLicenses: [
      { state: "IL", licenseNumber: "IL-CON-98765", licenseType: "General Contractor", expiresAt: new Date("2027-03-31") },
    ],

    // D. Scale
    plantCount: 3,
    fleetSize: 18,
    driverCount: 22,
    serviceRadiusMiles: 45,
    operatesOwnFleet: true,
    hasCentralDispatch: true,

    // E. Billing
    billingProvider: "manual",
    planTier: "professional",
    planSeats: 50,
    planPlantLimit: 10,
    planTruckLimit: 100,
    billingCurrency: "USD",

    // F. Config
    timezone: DEMO_TENANT_TIMEZONE,
    locale: "en-US",
    unitSystem: "imperial",
    currency: "USD",
    fiscalYearStartMonth: 1,
    dispatchMode: "copilot_suggest",
    copilotConfidenceThreshold: 0.85,
    features: {
      qcModule: true, gpsTracking: true, creditCheck: true, driverHos: true,
      asphaltModule: false, pumpScheduling: false, customerPortal: false, advancedAnalytics: false,
    },
    operationalDefaults: {
      defaultDrumTimeLimitMin: 90, shortLoadThresholdYd: 4, overtimeStartHour: 17,
      saturdayRateMultiplier: 1.5, defaultPourWindowMin: 60, minLoadSizeYd: 1,
      maxLoadsPerTruck: 10, washoutTimeSec: 300,
    },

    // G. Security
    dataResidencyRegion: "us-east",

    // H. Lifecycle
    status: "active",
    onboardingStep: "completed",
    onboardingCompletedAt: new Date("2025-01-15"),
    trialStart: new Date("2024-12-01"),
    trialEnd: new Date("2024-12-31"),
    activatedAt: new Date("2025-01-01"),

    // I. Metadata
    tags: ["demo", "professional"],
  });

  // --- Demo Users ---
  const demoUsers = [
    { id: "usr_demo_admin_001", email: "admin@demo.dcop.dev", name: "Maria Santos", status: "active", platformRole: "platform_admin" },
    { id: "usr_demo_dispatch_001", email: "dispatch@demo.dcop.dev", name: "Jake Morrison", status: "active" },
    { id: "usr_demo_plant_001", email: "plant@demo.dcop.dev", name: "Ray Chen", status: "active" },
  ];
  await db.insert(users).values(demoUsers);

  // --- Demo Memberships ---
  const demoMemberships = [
    { id: "mem_demo_001", tenantId: scenario.tenantId, userId: "usr_demo_admin_001", role: "owner", status: "active", acceptedAt: new Date("2025-01-01") },
    { id: "mem_demo_002", tenantId: scenario.tenantId, userId: "usr_demo_dispatch_001", role: "dispatcher", status: "active", acceptedAt: new Date("2025-01-15") },
    { id: "mem_demo_003", tenantId: scenario.tenantId, userId: "usr_demo_plant_001", role: "plant_manager", status: "active", acceptedAt: new Date("2025-02-01") },
  ];
  await db.insert(tenantMemberships).values(demoMemberships);

  // --- Preset Roles (RBAC) ---
  const demoRoles = Object.values(PRESET_ROLES).map((preset) => ({
    id: `role_demo_${preset.slug}`,
    tenantId: scenario.tenantId,
    slug: preset.slug,
    name: preset.name,
    description: preset.description,
    isSystem: true,
    permissions: preset.permissions,
  }));
  await db.insert(roles).values(demoRoles);

  // --- User ↔ Role assignments ---
  const demoUserRoles = [
    { id: "ur_demo_001", userId: "usr_demo_admin_001", membershipId: "mem_demo_001", roleId: "role_demo_admin" },
    { id: "ur_demo_002", userId: "usr_demo_dispatch_001", membershipId: "mem_demo_002", roleId: "role_demo_dispatcher" },
    { id: "ur_demo_003", userId: "usr_demo_plant_001", membershipId: "mem_demo_003", roleId: "role_demo_plant_manager" },
  ];
  await db.insert(userRoles).values(demoUserRoles);

  await db.insert(areas).values({
    id: "area-demo",
    tenantId: scenario.tenantId,
    name: "Chicago Metro",
    externalId: "AREA-CHI",
    status: "active",
    description: "Greater Chicago metropolitan dispatch area",
    sortOrder: 0,
  });

  await db.insert(plants).values(
    scenario.plants.map((plant) => ({
      id: plant.id,
      tenantId: plant.tenantId,
      externalId: plant.externalId,
      name: plant.name,
      areaId: plant.areaId,
      lat: plant.lat,
      lng: plant.lng,
      status: plant.status,
      cementSiloPct: plant.cementSiloPct,
      aggBinLevels: plant.aggBinLevels,
      batchQueueCount: plant.batchQueueCount,
      currentBatchTicketId: plant.currentBatchTicketId,
      avgBatchCycleMin: plant.avgBatchCycleMin,
      trucksOnYard: plant.trucksOnYard,
      lastUpdate: plant.lastUpdate,
      address: plant.address,
      phone: plant.phone,
      operatingHoursStart: plant.operatingHoursStart,
      operatingHoursEnd: plant.operatingHoursEnd,
      batchLaneCount: plant.batchLaneCount,
      maxDailyCapacityYd: plant.maxDailyCapacityYd,
      timezone: plant.timezone,
      plantManagerUserId: plant.plantManagerUserId,
      batchPanelIp: plant.batchPanelIp,
      batchPanelPort: plant.batchPanelPort,
      batchPanelProtocol: plant.batchPanelProtocol,
      batchPanelVendor: plant.batchPanelVendor,
      batchPanelEnabled: plant.batchPanelEnabled,
    })),
  );

  /* ------------------------------------------------------------------ */
  /*  Catalog: materials → recipes → mixes / additives / extras          */
  /*  Prices live in the unified `prices` table (base scope).            */
  /* ------------------------------------------------------------------ */

  await db.insert(materials).values([
    { id: "mat-cement", tenantId: scenario.tenantId, code: "CEM-I", name: "Type I/II Portland Cement", materialType: "cement", batchUom: "lb", inventoryUom: "ton", dosageUom: "lb", purchaseUom: "ton", sortOrder: 0 },
    { id: "mat-sand", tenantId: scenario.tenantId, code: "AGG-FINE", name: "Concrete Sand", materialType: "aggregate", subType: "fine", batchUom: "lb", inventoryUom: "ton", dosageUom: "lb", purchaseUom: "ton", sortOrder: 1 },
    { id: "mat-stone", tenantId: scenario.tenantId, code: "AGG-57", name: "#57 Coarse Aggregate", materialType: "aggregate", subType: "coarse", batchUom: "lb", inventoryUom: "ton", dosageUom: "lb", purchaseUom: "ton", sortOrder: 2 },
  ]);

  await db.insert(plantMaterials).values([
    { id: "pm-cement", tenantId: scenario.tenantId, plantId: "plant-north", materialId: "mat-cement", supplier: "Lehigh Hanson", costPerUnit: "0.0620", specificGravity: "3.1500" },
    { id: "pm-sand", tenantId: scenario.tenantId, plantId: "plant-north", materialId: "mat-sand", supplier: "Vulcan Materials", costPerUnit: "0.0085", specificGravity: "2.6500", absorptionPct: "1.200", currentMoisturePct: "4.500" },
    { id: "pm-stone", tenantId: scenario.tenantId, plantId: "plant-north", materialId: "mat-stone", supplier: "Vulcan Materials", costPerUnit: "0.0078", specificGravity: "2.7000", absorptionPct: "0.800", currentMoisturePct: "1.500" },
  ]);

  await db.insert(mixes).values([
    { id: "mix-3000", tenantId: scenario.tenantId, code: "RM-3000", name: "3000 PSI Ready-Mix", businessLine: "ready_mix", specType: "performance", unitOfMeasure: "yd", listPricePerUnit: "125.00", sortOrder: 0, specs: { psiRating: 3000, slumpIn: 4, maxAggSizeIn: 1, airEntrained: false, cementType: "Type I/II", maxDrumTimeMin: 90 } },
    { id: "mix-4000", tenantId: scenario.tenantId, code: "RM-4000", name: "4000 PSI Ready-Mix", businessLine: "ready_mix", specType: "performance", unitOfMeasure: "yd", listPricePerUnit: "138.00", sortOrder: 1, specs: { psiRating: 4000, slumpIn: 4, maxAggSizeIn: 0.75, airEntrained: true, cementType: "Type I/II", maxDrumTimeMin: 90 } },
  ]);

  await db.insert(plantMixes).values([
    { id: "plmix-3000", tenantId: scenario.tenantId, plantId: "plant-north", mixId: "mix-3000", plantMixCode: "N-3000", materialCostPerUnit: "62.50", plantPricePerUnit: "125.00", available: true },
    { id: "plmix-4000", tenantId: scenario.tenantId, plantId: "plant-north", mixId: "mix-4000", plantMixCode: "N-4000", materialCostPerUnit: "71.00", plantPricePerUnit: "138.00", available: true },
  ]);

  await db.insert(plantMixMaterials).values([
    { id: "pmm-3000-cem", plantMixId: "plmix-3000", plantMaterialId: "pm-cement", quantityPerUnit: "517.0000", quantityUom: "lb", sortOrder: 0 },
    { id: "pmm-3000-sand", plantMixId: "plmix-3000", plantMaterialId: "pm-sand", quantityPerUnit: "1350.0000", quantityUom: "lb", sortOrder: 1 },
    { id: "pmm-3000-stone", plantMixId: "plmix-3000", plantMaterialId: "pm-stone", quantityPerUnit: "1800.0000", quantityUom: "lb", sortOrder: 2 },
    { id: "pmm-4000-cem", plantMixId: "plmix-4000", plantMaterialId: "pm-cement", quantityPerUnit: "611.0000", quantityUom: "lb", sortOrder: 0 },
    { id: "pmm-4000-sand", plantMixId: "plmix-4000", plantMaterialId: "pm-sand", quantityPerUnit: "1300.0000", quantityUom: "lb", sortOrder: 1 },
    { id: "pmm-4000-stone", plantMixId: "plmix-4000", plantMaterialId: "pm-stone", quantityPerUnit: "1750.0000", quantityUom: "lb", sortOrder: 2 },
  ]);

  await db.insert(additives).values([
    { id: "add-accel", tenantId: scenario.tenantId, code: "ACCEL", name: "Non-Chloride Accelerator", unitOfMeasure: "oz", pricePerUnit: "8.50", affectsDrumTime: true, drumTimeAdjustMin: -10 },
    { id: "add-wr", tenantId: scenario.tenantId, code: "WR", name: "Mid-Range Water Reducer", unitOfMeasure: "oz", pricePerUnit: "4.25", affectsDrumTime: false },
  ]);

  await db.insert(extras).values([
    { id: "extra-sat", tenantId: scenario.tenantId, code: "SAT-DEL", name: "Saturday Delivery", extraType: "surcharge", scope: "order", calcMethod: "flat", calcRate: "150.0000", trigger: "weekend" },
    { id: "extra-short", tenantId: scenario.tenantId, code: "SHORT-LOAD", name: "Short Load Fee", extraType: "fee", scope: "load", calcMethod: "per_yd_under", calcRate: "35.0000", calcThreshold: "8.00", trigger: "small_load" },
  ]);

  await db.insert(prices).values([
    { id: "prc-mix-3000", tenantId: scenario.tenantId, productType: "mix", productId: "mix-3000", scope: "base", scopeId: null, pricePerUnit: "125.00", effectiveFrom: new Date("2020-01-01"), status: "active" },
    { id: "prc-mix-4000", tenantId: scenario.tenantId, productType: "mix", productId: "mix-4000", scope: "base", scopeId: null, pricePerUnit: "138.00", effectiveFrom: new Date("2020-01-01"), status: "active" },
    { id: "prc-add-accel", tenantId: scenario.tenantId, productType: "additive", productId: "add-accel", scope: "base", scopeId: null, pricePerUnit: "8.50", effectiveFrom: new Date("2020-01-01"), status: "active" },
    { id: "prc-add-wr", tenantId: scenario.tenantId, productType: "additive", productId: "add-wr", scope: "base", scopeId: null, pricePerUnit: "4.25", effectiveFrom: new Date("2020-01-01"), status: "active" },
    { id: "prc-extra-sat", tenantId: scenario.tenantId, productType: "extra", productId: "extra-sat", scope: "base", scopeId: null, calcRate: "150.0000", calcMethod: "flat", effectiveFrom: new Date("2020-01-01"), status: "active" },
    { id: "prc-extra-short", tenantId: scenario.tenantId, productType: "extra", productId: "extra-short", scope: "base", scopeId: null, calcRate: "35.0000", calcMethod: "per_yd_under", calcThreshold: "8.00", effectiveFrom: new Date("2020-01-01"), status: "active" },
  ]);

  await db.insert(trucks).values(
    scenario.trucks.map((truck) => ({
      id: truck.id,
      tenantId: truck.tenantId,
      externalId: truck.externalId,
      name: truck.name,
      lat: truck.lat,
      lng: truck.lng,
      speed: truck.speed,
      heading: truck.heading,
      status: truck.status,
      currentTicketId: truck.currentTicketId,
      drumLoadedYd: truck.drumLoadedYd,
      drumTimeMin: truck.drumTimeMin,
      driverId: truck.driverId,
      driverHoursRemaining: truck.driverHoursRemaining,
      homePlantId: truck.homePlantId,
      lastGpsUpdate: truck.lastGpsUpdate,
      lastDispatchUpdate: truck.lastDispatchUpdate,
    })),
  );

  await db.insert(workers).values(
    demoWorkers.map((worker) => ({
      ...worker,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })),
  );

  await db.insert(shiftTemplates).values({
    id: templateId,
    tenantId: scenario.tenantId,
    name: "North Yard Weekday Drivers",
    description: "Default weekday start pattern for North Yard drivers.",
    workerType: "driver",
    plantId: "plant-north",
    effectiveStart: weekDates[0],
    effectiveEnd: null,
    isActive: true,
    createdByUserId: "usr_demo_dispatch_001",
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  await db.insert(shiftTemplateDays).values(
    [1, 2, 3, 4, 5].map((dayOfWeek, index) => ({
      id: templateDayIds[index],
      shiftTemplateId: templateId,
      dayOfWeek,
      startTime: dayOfWeek === 3 ? "05:30" : "05:00",
      endTime: "15:00",
      deadheadPlantId: "plant-north",
      assignedPlantId: "plant-north",
    })),
  );

  await db.insert(shiftTemplateWorkers).values(
    ["driver-12", "wkr_demo_002", "wkr_demo_003"].map((workerId, index) => ({
      id: templateWorkerIds[index],
      shiftTemplateId: templateId,
      workerId,
    })),
  );

  await db.insert(demandTemplates).values({
    id: demandTemplateId,
    tenantId: scenario.tenantId,
    name: "Standard Week Driver Demand",
    description: "Recurring driver headcount targets for North Yard.",
    workerType: "driver",
    effectiveStart: weekDates[0],
    effectiveEnd: null,
    isActive: true,
    createdByUserId: "usr_demo_dispatch_001",
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  await db.insert(demandTemplateDays).values(
    [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek, index) => ({
      id: demandTemplateDayIds[index],
      demandTemplateId,
      dayOfWeek,
      plantId: "plant-north",
      workersNeeded: dayOfWeek === 6 ? 2 : dayOfWeek === 0 ? 1 : 3,
    })),
  );

  await db.insert(plantStaffingDemands).values(
    demoDemands.map((demand) => ({
      ...demand,
      createdAt: now,
      updatedAt: now,
    })),
  );

  await db.insert(scheduleAssignments).values(
    demoAssignments.map((assignment) => ({
      ...assignment,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })),
  );

  await db.insert(tickets).values(
    scenario.tickets.map((ticket) => ({
      id: ticket.id,
      tenantId: ticket.tenantId,
      externalId: ticket.externalId,
      orderId: ticket.orderId,
      customerId: ticket.customerId,
      plantId: ticket.plantId,
      truckId: ticket.truckId,
      mixId: ticket.mixId,
      quantityYd: String(ticket.quantityYd),
      status: ticket.status,
      scheduledTime: ticket.scheduledTime,
      batchStartTime: ticket.batchStartTime,
      batchEndTime: ticket.batchEndTime,
      departPlantTime: ticket.departPlantTime,
      arriveAtSiteTime: ticket.arriveAtSiteTime,
      startPourTime: ticket.startPourTime,
      endPourTime: ticket.endPourTime,
      departSiteTime: ticket.departSiteTime,
      returnPlantTime: ticket.returnPlantTime,
      actualWeights: ticket.actualWeights,
      waterTotal: ticket.waterTotal,
      slump: ticket.slump,
      createdBy: ticket.createdBy,
      copilotReasoning: ticket.copilotReasoning,
      copilotConfidence: ticket.copilotConfidence,
      dispatcherOverride: ticket.dispatcherOverride,
      overrideDetails: ticket.overrideDetails,
      predictedEtaToSite: ticket.predictedEtaToSite,
      predictedDrumTime: ticket.predictedDrumTime,
      predictedWaitAtSite: ticket.predictedWaitAtSite,
      predictedRoundTrip: ticket.predictedRoundTrip,
    })),
  );

  await db.insert(copilotSuggestions).values(
    suggestions.map((suggestion) => ({
      id: suggestion.id,
      tenantId: suggestion.tenantId,
      timestamp: suggestion.timestamp,
      type: suggestion.type,
      severity: suggestion.severity,
      title: suggestion.title,
      description: suggestion.description,
      reasoning: suggestion.reasoning,
      confidence: suggestion.confidence,
      suggestedAction: suggestion.suggestedAction,
      relatedEntities: suggestion.relatedEntities,
      dispatcherResponse: suggestion.dispatcherResponse,
      dispatcherModification: suggestion.dispatcherModification,
      respondedAt: suggestion.respondedAt,
    })),
  );

  return {
    tenantId: scenario.tenantId,
    tickets: scenario.tickets.length,
    trucks: scenario.trucks.length,
    plants: scenario.plants.length,
    suggestions: suggestions.length,
    workers: demoWorkers.length,
    assignments: demoAssignments.length,
    users: demoUsers.length,
    memberships: demoMemberships.length,
    roles: demoRoles.length,
    userRoles: demoUserRoles.length,
  };
}

async function main() {
  const clients = createDatabaseClients();

  try {
    const summary = await seedDemoTenant(clients, new Date());
    console.log(
      `Seeded tenant ${summary.tenantId}: ${summary.tickets} ticket(s), ${summary.trucks} truck(s), ` +
      `${summary.plants} plant(s), ${summary.suggestions} suggestion(s), ` +
      `${summary.workers} worker(s), ${summary.assignments} schedule assignment(s), ` +
      `${summary.users} user(s), ${summary.memberships} membership(s), ` +
      `${summary.roles} role(s), ${summary.userRoles} user-role(s).`,
    );
  } finally {
    await closeDatabaseClients(clients);
  }
}

await main();
