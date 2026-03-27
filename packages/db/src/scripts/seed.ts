import "dotenv/config";

import { createDemoDispatchScenario, defaultRulesEngine } from "@dcop/copilot";

import { PRESET_ROLES } from "@dcop/shared";

import { closeDatabaseClients, createDatabaseClients, requireDatabase, type DatabaseClients } from "../client";
import { areas, copilotSuggestions, plants, roles, tenantMemberships, tenants, tickets, trucks, userRoles, users } from "../schema";

const DEMO_TENANT_TIMEZONE = "America/Chicago";

async function seedDemoTenant(clients: DatabaseClients, now = new Date()) {
  const db = requireDatabase(clients);
  const scenario = createDemoDispatchScenario(now);
  const suggestions = defaultRulesEngine.evaluate(scenario);

  await db.delete(copilotSuggestions);
  await db.delete(tickets);
  await db.delete(trucks);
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
    { id: "usr_demo_admin_001", email: "admin@demo.dcop.dev", name: "Maria Santos", status: "active" },
    { id: "usr_demo_dispatch_001", email: "dispatch@demo.dcop.dev", name: "Jake Morrison", status: "active" },
    { id: "usr_demo_plant_001", email: "plant@demo.dcop.dev", name: "Ray Chen", status: "active" },
    { id: "usr_demo_driver_001", email: "driver@demo.dcop.dev", name: "Carlos Rivera", status: "active" },
    { id: "usr_demo_viewer_001", email: "viewer@demo.dcop.dev", name: "Sarah Kim", status: "active" },
  ];
  await db.insert(users).values(demoUsers);

  // --- Demo Memberships ---
  const demoMemberships = [
    { id: "mem_demo_001", tenantId: scenario.tenantId, userId: "usr_demo_admin_001", role: "owner", status: "active", acceptedAt: new Date("2025-01-01") },
    { id: "mem_demo_002", tenantId: scenario.tenantId, userId: "usr_demo_dispatch_001", role: "dispatcher", status: "active", acceptedAt: new Date("2025-01-15") },
    { id: "mem_demo_003", tenantId: scenario.tenantId, userId: "usr_demo_plant_001", role: "plant_manager", status: "active", acceptedAt: new Date("2025-02-01") },
    { id: "mem_demo_004", tenantId: scenario.tenantId, userId: "usr_demo_driver_001", role: "driver", status: "active", acceptedAt: new Date("2025-02-15") },
    { id: "mem_demo_005", tenantId: scenario.tenantId, userId: "usr_demo_viewer_001", role: "viewer", status: "active", acceptedAt: new Date("2025-03-01") },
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
  // Custom "viewer" role (not a preset — demonstrates custom roles)
  demoRoles.push({
    id: "role_demo_viewer",
    tenantId: scenario.tenantId,
    slug: "viewer",
    name: "View Only",
    description: "Read-only access to operational data. No write permissions.",
    isSystem: false,
    permissions: {
      dispatch: ["read"],
      plant_ops: ["read"],
      fleet: ["read"],
      drivers: ["read"],
      customers: ["read"],
      orders: ["read"],
      mix_designs: ["read"],
      reports: ["read"],
    },
  });
  await db.insert(roles).values(demoRoles);

  // --- User ↔ Role assignments ---
  const demoUserRoles = [
    { id: "ur_demo_001", userId: "usr_demo_admin_001", roleId: "role_demo_admin" },
    { id: "ur_demo_002", userId: "usr_demo_dispatch_001", roleId: "role_demo_dispatcher" },
    { id: "ur_demo_003", userId: "usr_demo_plant_001", roleId: "role_demo_plant_manager" },
    { id: "ur_demo_004", userId: "usr_demo_driver_001", roleId: "role_demo_driver" },
    { id: "ur_demo_005", userId: "usr_demo_viewer_001", roleId: "role_demo_viewer" },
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
      quantityYd: ticket.quantityYd,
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
      `${summary.users} user(s), ${summary.memberships} membership(s), ` +
      `${summary.roles} role(s), ${summary.userRoles} user-role(s).`,
    );
  } finally {
    await closeDatabaseClients(clients);
  }
}

await main();
