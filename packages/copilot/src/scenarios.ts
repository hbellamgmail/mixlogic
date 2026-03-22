import type { CopilotSuggestion, Customer, Mix, Plant, Ticket, Truck } from "@dcop/types";

import type { CopilotHarnessScenario } from "./harness";
import { defaultRulesEngine } from "./default-rules";

const DEMO_TENANT_ID = "demo-tenant";
const FIXED_NOW = new Date("2026-03-12T15:00:00.000Z");

export interface DemoDispatchScenario {
  tenantId: string;
  now: Date;
  trucks: Truck[];
  tickets: Ticket[];
  plants: Plant[];
  customers: Customer[];
  mixes: Mix[];
}

function createMix(tenantId: string): Mix {
  return {
    id: "mix-4000-fiber",
    tenantId,
    externalId: "4000-FIBER",
    code: "4000-4-34-F",
    name: "4000 PSI with fiber",
    businessLine: "ready_mix",
    status: "active",
    specs: {
      psiRating: 4000,
      slumpIn: 4,
      maxAggSizeIn: 0.75,
      airEntrained: true,
      cementType: "I",
      maxDrumTimeMin: 60,
    },
    specType: "performance",
    dotSpec: null,
    category: "structural",
    tags: ["fiber"],
    specialInstructions: null,
    listPricePerUnit: 165,
    unitOfMeasure: "yd",
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };
}

function createCustomer(tenantId: string, now: Date): Customer {
  return {
    id: "customer-riverfront",
    tenantId,
    externalId: "RIVERFRONT",
    code: "RIVFRT",
    name: "Riverfront Contractors",
    dba: null,
    status: "active",
    customerType: "general_contractor",
    parentCustomerId: null,
    creditStatus: "approved",
    creditLimit: 120_000,
    creditUsed: 65_000,
    paymentTerms: "net_30",
    overdueAmount: 0,
    taxExempt: false,
    taxExemptCertNo: null,
    taxExemptExpiry: null,
    poRequired: true,
    billingAddress: null,
    mailingAddress: null,
    phone: null,
    email: null,
    website: null,
    priorityTier: "strategic",
    defaultPlantId: "plant-north",
    salesRepId: null,
    ytdVolumeYd: 10_420,
    lifetimeVolumeYd: 42_800,
    avgMarginPct: 18,
    avgSiteWaitMin: 11,
    notes: null,
    metadata: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

function createBaseTicket(tenantId: string, now: Date): Ticket {
  return {
    id: "ticket-4829",
    tenantId,
    externalId: "TK-4829",
    ticketNumber: "4829",
    orderId: "order-771",
    customerId: "customer-riverfront",
    jobId: null,
    plantId: "plant-north",
    truckId: "truck-12",
    driverId: null,
    mixId: "mix-4000-fiber",
    plantMixId: null,
    loadNumber: null,
    totalLoads: null,
    quantityYd: 9,
    quantityOrdered: null,
    quantityBatched: null,
    quantityDischarged: null,
    quantityReturned: null,
    cumulativeDelivered: null,
    quantityUnit: "yd",
    status: "in_transit",
    billingStatus: "unbilled",
    scheduledTime: new Date(now.getTime() - 35 * 60_000),
    assignedTime: null,
    batchStartTime: new Date(now.getTime() - 44 * 60_000),
    batchEndTime: new Date(now.getTime() - 40 * 60_000),
    waterAddedTime: null,
    departPlantTime: new Date(now.getTime() - 38 * 60_000),
    arriveAtSiteTime: null,
    startPourTime: null,
    endPourTime: null,
    departSiteTime: null,
    returnPlantTime: null,
    actualWeights: null,
    targetWeights: null,
    waterTotal: null,
    waterWithheld: null,
    maxWaterAllowedAtSite: null,
    waterAddedAtSite: null,
    slump: null,
    airContent: null,
    concreteTemperature: null,
    ambientTemperature: null,
    unitWeight: null,
    timeLimitForDischarge: null,
    dischargeTimeExceeded: false,
    grossWeightLbs: null,
    tareWeightLbs: null,
    netWeightLbs: null,
    hmaTemperatureF: null,
    acContentPct: null,
    heldAt: null,
    outcomeType: null,
    responsibility: "none",
    outcome: null,
    outcomeAt: null,
    outcomeReason: null,
    outcomeNotes: null,
    outcomeBy: null,
    returnReason: null,
    returnNotes: null,
    returnDisposition: null,
    rejectedAt: null,
    rejectReason: null,
    rejectNotes: null,
    rejectFault: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelReason: null,
    cancelChargeType: null,
    voidedAt: null,
    voidedBy: null,
    voidReason: null,
    customerSignature: null,
    signedByName: null,
    signedAt: null,
    waitTimeMin: null,
    isShortLoad: false,
    isOvertime: false,
    shortLoadFee: null,
    waitTimeFee: null,
    overtimeSurcharge: null,
    createdBy: "copilot_suggested",
    copilotReasoning: "Best fit based on route length and plant queue.",
    copilotConfidence: 0.84,
    dispatcherOverride: false,
    overrideDetails: null,
    predictedEtaToSite: 16,
    predictedDrumTime: 70,
    predictedWaitAtSite: 8,
    predictedRoundTrip: 94,
    notes: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

function createBaseTruck(tenantId: string, now: Date): Truck {
  return {
    id: "truck-12",
    tenantId,
    externalId: "T-12",
    name: "Truck 12",
    truckNumber: "T-12",
    lat: 41.881,
    lng: -87.624,
    speed: 11,
    heading: 78,
    status: "en_route",
    currentTicketId: "ticket-4829",
    drumLoadedYd: 9,
    drumTimeMin: 37,
    driverId: "driver-12",
    driverHoursRemaining: 6.5,
    lastGpsUpdate: now,
    lastDispatchUpdate: now,
    vin: null,
    licensePlate: null,
    licensePlateState: null,
    registrationExpiry: null,
    truckType: "rear_discharge",
    chassisMake: "Mack",
    chassisModel: "Granite",
    chassisYear: 2022,
    drumCapacityYd: 10,
    axleCount: 3,
    gvwrLbs: 66000,
    tareLbs: 28000,
    transmissionType: "automatic",
    fuelType: "diesel",
    homePlantId: "plant-north",
    assignmentType: "dedicated",
    currentPlantId: null,
    ownershipType: "owned",
    gpsDeviceId: null,
    gpsProvider: null,
    eldDeviceId: null,
    dotInspectionExpiry: null,
    insuranceExpiry: null,
    insuranceCarrier: null,
    lastPreventiveMaintenanceDate: null,
    nextPreventiveMaintenanceMiles: null,
    odometer: null,
    engineHours: null,
    hourlyOperatingCost: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

function createBasePlant(tenantId: string, now: Date): Plant {
  return {
    id: "plant-north",
    tenantId,
    externalId: "PL-N",
    name: "North Yard",
    lat: 41.905,
    lng: -87.648,
    status: "online",
    cementSiloPct: 62,
    aggBinLevels: { coarse: 71, fine: 58 },
    batchQueueCount: 3,
    currentBatchTicketId: "ticket-4829",
    avgBatchCycleMin: 4,
    trucksOnYard: 5,
    lastUpdate: now,
    areaId: "area-demo",
    address: null,
    phone: null,
    operatingHoursStart: "05:00",
    operatingHoursEnd: "17:00",
    batchLaneCount: 3,
    maxDailyCapacityYd: 2400,
    timezone: "America/Chicago",
    plantManagerUserId: null,
    batchPanelIp: null,
    batchPanelPort: null,
    batchPanelProtocol: null,
    batchPanelVendor: null,
    batchPanelEnabled: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

export function createDemoDispatchScenario(now = FIXED_NOW): DemoDispatchScenario {
  const tenantId = DEMO_TENANT_ID;
  const trucks = [createBaseTruck(tenantId, now)];
  const tickets = [createBaseTicket(tenantId, now)];
  const plants = [createBasePlant(tenantId, now)];
  const customers = [createCustomer(tenantId, now)];
  const mixes = [createMix(tenantId)];

  return {
    tenantId,
    now,
    trucks,
    tickets,
    plants,
    customers,
    mixes,
  };
}

export function createDemoSuggestions(now = FIXED_NOW): CopilotSuggestion[] {
  return defaultRulesEngine.evaluate(createDemoDispatchScenario(now));
}

export function createCopilotHarnessScenarios(now = FIXED_NOW): CopilotHarnessScenario[] {
  const demo = createDemoDispatchScenario(now);

  const drumScenario = createDemoDispatchScenario(now);
  drumScenario.trucks = [
    {
      ...drumScenario.trucks[0],
      speed: 25,
      drumTimeMin: 55,
    },
  ];
  drumScenario.tickets = [
    {
      ...drumScenario.tickets[0],
      predictedEtaToSite: 6,
      predictedDrumTime: 58,
    },
  ];

  const lowMaterialScenario = createDemoDispatchScenario(now);
  lowMaterialScenario.trucks = [
    {
      ...lowMaterialScenario.trucks[0],
      speed: 26,
    },
  ];
  lowMaterialScenario.tickets = [
    {
      ...lowMaterialScenario.tickets[0],
      predictedEtaToSite: 9,
      predictedDrumTime: 72,
    },
  ];
  lowMaterialScenario.plants = [
    {
      ...lowMaterialScenario.plants[0],
      cementSiloPct: 17,
      aggBinLevels: { coarse: 48, fine: 18 },
    },
  ];

  const idleTruckScenario = createDemoDispatchScenario(now);
  idleTruckScenario.trucks = [
    {
      ...idleTruckScenario.trucks[0],
      status: "idle",
      currentTicketId: null,
      speed: 0,
      drumTimeMin: 0,
      lastDispatchUpdate: new Date(now.getTime() - 32 * 60_000),
    },
  ];
  idleTruckScenario.tickets = [];
  idleTruckScenario.plants = [
    {
      ...idleTruckScenario.plants[0],
      currentBatchTicketId: null,
    },
  ];

  const quietScenario = createDemoDispatchScenario(now);
  quietScenario.trucks = [
    {
      ...quietScenario.trucks[0],
      speed: 31,
      drumTimeMin: 18,
    },
  ];
  quietScenario.tickets = [
    {
      ...quietScenario.tickets[0],
      predictedEtaToSite: 8,
      predictedDrumTime: 70,
    },
  ];

  return [
    {
      id: "eta-slip-demo",
      title: "Detect slow in-transit deliveries",
      description: "An en-route truck slows below the healthy speed envelope for a predicted 16-minute delivery.",
      input: demo,
      expectations: {
        required: [
          {
            type: "eta_slipping",
            severity: "info",
            relatedTruckIds: ["truck-12"],
            relatedTicketIds: ["ticket-4829"],
          },
        ],
        forbidden: [
          {
            type: "plant_material_low",
          },
        ],
        minSuggestionCount: 1,
        maxSuggestionCount: 1,
      },
    },
    {
      id: "drum-time-risk",
      title: "Warn before drum-time exhaustion",
      description: "A load approaches its drum-time ceiling while still in transit.",
      input: drumScenario,
      expectations: {
        required: [
          {
            type: "drum_time_warning",
            severity: "critical",
            relatedTruckIds: ["truck-12"],
          },
        ],
        forbidden: [
          {
            type: "eta_slipping",
          },
        ],
        minSuggestionCount: 1,
        maxSuggestionCount: 1,
      },
    },
    {
      id: "plant-material-risk",
      title: "Raise low-inventory plant alerts",
      description: "Low cement and sand inventory should emit a replenishment warning.",
      input: lowMaterialScenario,
      expectations: {
        required: [
          {
            type: "plant_material_low",
            severity: "critical",
            relatedPlantIds: ["plant-north"],
          },
        ],
        forbidden: [
          {
            type: "eta_slipping",
          },
        ],
        minSuggestionCount: 1,
        maxSuggestionCount: 1,
      },
    },
    {
      id: "idle-truck-gap",
      title: "Surface idle utilization gaps",
      description: "An unassigned truck idle for more than 30 minutes should trigger review.",
      input: idleTruckScenario,
      expectations: {
        required: [
          {
            type: "truck_idle_alert",
            severity: "info",
            relatedTruckIds: ["truck-12"],
          },
        ],
        maxSuggestionCount: 1,
      },
    },
    {
      id: "quiet-route",
      title: "Suppress noise in healthy cases",
      description: "Healthy runs should not produce gratuitous copilot suggestions.",
      input: quietScenario,
      expectations: {
        maxSuggestionCount: 0,
      },
    },
  ];
}
