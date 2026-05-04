import type {
  AttentionItemViewModel,
  CopilotMetricsViewModel,
  CopilotStatusViewModel,
  DecisionLogEntryViewModel,
  EnrichedMetricViewModel,
  FleetPulseSegment,
  FleetSummaryViewModel,
  ProjectViewModel,
  LaneViewModel,
  PlantCapacityViewModel,
  PlantDashboardViewModel,
  PlantMiniViewModel,
  PlantOpsCardViewModel,
  PlantViewModel,
  ShiftContextViewModel,
  SiloViewModel,
  SuggestionViewModel,
  TurnTimeEntryViewModel,
} from "@dcop/types";

const MOCK_TENANT = { name: "Chicago Central", workspace: "Dcop demo tenant" };
const MOCK_DATE_LABEL = "Thursday, March 12";

export const mockProjects: ProjectViewModel[] = [
  {
    id: "job-2041",
    code: "J-2041",
    customerName: "Summit Structural",
    siteAddress: "Meadow Tower Core",
    mixDescription: "5K pump, 1% accelerator",
    windowLabel: "10:00 AM to 11:20 AM",
    priority: "danger",
    stageLabel: "At risk",
    plantName: "North Yard",
    dispatcherNote: "Customer is holding crane crew. A second slip risks a crew reset.",
    aiSummary: "Reassign the follow-up load before North Yard queue drift compounds.",
    loads: [
      { id: "ld-4829", code: "LD-4829", scheduledAt: "9:42 AM", promisedAt: "10:05 AM", truckName: "Truck 214", status: "en-route", quantityYd: 10 },
      { id: "ld-4831", code: "LD-4831", scheduledAt: "10:06 AM", promisedAt: "10:32 AM", truckName: "Truck 118", status: "loading", quantityYd: 10 },
      { id: "ld-4834", code: "LD-4834", scheduledAt: "10:28 AM", promisedAt: "10:58 AM", truckName: "Unassigned", status: "watch", quantityYd: 10 },
    ],
  },
  {
    id: "job-2058",
    code: "J-2058",
    customerName: "River Bend Builders",
    siteAddress: "West Loop Footings",
    mixDescription: "6K footing, low-temp set",
    windowLabel: "10:40 AM to 11:10 AM",
    priority: "warning",
    stageLabel: "Watch closely",
    plantName: "South Gate",
    dispatcherNote: "Mix path needs explicit approval if the plant queue climbs over 10 minutes.",
    aiSummary: "Keep the mix at South Gate until the first truck clears, then confirm plant fit.",
    loads: [
      { id: "ld-4840", code: "LD-4840", scheduledAt: "10:18 AM", promisedAt: "10:44 AM", truckName: "Truck 129", status: "scheduled", quantityYd: 8 },
      { id: "ld-4844", code: "LD-4844", scheduledAt: "10:42 AM", promisedAt: "11:02 AM", truckName: "Truck 501", status: "watch", quantityYd: 8 },
    ],
  },
  {
    id: "job-2002",
    code: "J-2002",
    customerName: "Lakeside Concrete",
    siteAddress: "Lakeside Garage Ramp",
    mixDescription: "4K wall, standard set",
    windowLabel: "12:00 PM to 1:10 PM",
    priority: "success",
    stageLabel: "On track",
    plantName: "River Batch",
    dispatcherNote: "Auto-managed. No site variance reported.",
    aiSummary: "Spacing is holding inside plan. No action required.",
    loads: [
      { id: "ld-4850", code: "LD-4850", scheduledAt: "11:40 AM", promisedAt: "12:08 PM", truckName: "Truck 275", status: "scheduled", quantityYd: 8 },
      { id: "ld-4854", code: "LD-4854", scheduledAt: "12:02 PM", promisedAt: "12:28 PM", truckName: "Truck 312", status: "scheduled", quantityYd: 8 },
    ],
  },
  {
    id: "job-2015",
    code: "J-2015",
    customerName: "Metro School Works",
    siteAddress: "Benton Elementary",
    mixDescription: "3.5K exterior flatwork",
    windowLabel: "1:10 PM to 1:50 PM",
    priority: "info",
    stageLabel: "Scheduled",
    plantName: "South Gate",
    dispatcherNote: "Short haul. Standard staffing will cover.",
    aiSummary: "Healthy route and plant balance. No intervention required.",
    loads: [
      { id: "ld-4861", code: "LD-4861", scheduledAt: "12:52 PM", promisedAt: "1:16 PM", truckName: "Truck 188", status: "scheduled", quantityYd: 7 },
    ],
  },
  {
    id: "job-1964",
    code: "J-1964",
    customerName: "Harbor Utilities",
    siteAddress: "Harbor Service Pads",
    mixDescription: "5K utility pad mix",
    windowLabel: "2:00 PM to 2:50 PM",
    priority: "success",
    stageLabel: "On track",
    plantName: "River Batch",
    dispatcherNote: "No customer variance. Copilot is maintaining the cadence.",
    aiSummary: "Low risk. Plant and fleet conditions support the plan.",
    loads: [
      { id: "ld-4870", code: "LD-4870", scheduledAt: "1:40 PM", promisedAt: "2:04 PM", truckName: "Truck 611", status: "scheduled", quantityYd: 9 },
    ],
  },
];

export const mockPlants: PlantViewModel[] = [
  { id: "plant-1", name: "North Yard", status: "online", tone: "warning", throughputLabel: "92 yd/hr", queueLabel: "6 trucks", note: "One batch lane is offline. Avoid sending low-priority work here." },
  { id: "plant-2", name: "River Batch", status: "online", tone: "success", throughputLabel: "126 yd/hr", queueLabel: "3 trucks", note: "Best overflow option for standard-set projects." },
  { id: "plant-3", name: "South Gate", status: "online", tone: "info", throughputLabel: "104 yd/hr", queueLabel: "2 trucks", note: "Stable for specialty work as long as queue time stays contained." },
];

export const mockSuggestions: SuggestionViewModel[] = [
  {
    id: "cop-1",
    title: "Reassign Truck 214 after unload",
    category: "Truck reassignment",
    priorityTone: "danger",
    projectCode: "J-2041",
    reasoning: "North Yard queue drift will likely push Load 03 beyond the crane window.",
    impact: "Prevents a crew reset and keeps Meadow Tower inside its commitment.",
    recommendedAction: "Approve the truck swap and alert the site to a 6 minute spacing change.",
    confidence: 0.91,
    confidenceLabel: "91%",
    relatedEntities: { truckIds: ["truck-214"], ticketIds: ["ld-4834"] },
    dispatcherResponse: "pending",
  },
  {
    id: "cop-2",
    title: "Keep Parkline at River Batch for now",
    category: "Plant routing",
    priorityTone: "warning",
    projectCode: "J-1987",
    reasoning: "Traffic variance is rising, but current plant throughput can still absorb the load.",
    impact: "Avoids unnecessary yard churn while keeping the deck pour on plan.",
    recommendedAction: "Hold the current plan for 12 more minutes before considering a reroute.",
    confidence: 0.77,
    confidenceLabel: "77%",
    relatedEntities: { plantIds: ["plant-2"] },
    dispatcherResponse: "pending",
  },
  {
    id: "cop-3",
    title: "Require approval before releasing Load 02",
    category: "Mix-sensitive",
    priorityTone: "warning",
    projectCode: "J-2058",
    reasoning: "The footing mix stays viable only if South Gate queue time remains controlled.",
    impact: "Protects the spec while limiting schedule slip to a manageable window.",
    recommendedAction: "Approve or hold the second load after the first truck clears the plant queue.",
    confidence: 0.84,
    confidenceLabel: "84%",
    relatedEntities: { plantIds: ["plant-3"], ticketIds: ["ld-4844"] },
    dispatcherResponse: "pending",
  },
];

export const mockAttentionItems: AttentionItemViewModel[] = [
  { id: "attn-1", tone: "danger", title: "J-2041 slipping", detail: "Reassign Truck 214 before crane window closes", source: "project", href: "/dispatch", urgencyLabel: "8 min to act" },
  { id: "attn-2", tone: "warning", title: "J-2058 queue risk", detail: "Hold routing until South Gate clears", source: "project", href: "/dispatch", urgencyLabel: "20 min" },
  { id: "attn-3", tone: "warning", title: "North Yard lane offline", detail: "One batch lane down — avoid low-priority work", source: "plant", href: "/plants" },
  { id: "attn-4", tone: "info", title: "Approve load 02 release", detail: "Mix-sensitive hold on J-2058 second load", source: "copilot", href: "/copilot", urgencyLabel: "When ready" },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const mockShiftContext: ShiftContextViewModel = {
  greeting: getGreeting(),
  timeRemainingLabel: "2h 40m left in shift",
  loadsRemainingLabel: "6 loads remaining",
  dateLabel: MOCK_DATE_LABEL,
  tenantName: MOCK_TENANT.name,
};

export const mockFleetPulse: FleetPulseSegment[] = [
  { status: "en_route", label: "En route", count: 12, tone: "info" },
  { status: "loading", label: "Loading", count: 4, tone: "success" },
  { status: "at_plant", label: "At plant", count: 3, tone: "neutral" },
  { status: "idle", label: "Idle", count: 2, tone: "warning" },
  { status: "down", label: "Down", count: 1, tone: "danger" },
];

export const mockEnrichedMetrics: EnrichedMetricViewModel[] = [
  { label: "Projects today", value: "14", delta: "+2 since 10 AM", tone: "info" },
  { label: "Active loads", value: "28", context: "8 in transit now", tone: "info" },
  { label: "Pending approvals", value: "3", context: "Oldest: 12 min ago", tone: "danger" },
  { label: "On-time rate", value: "91%", delta: "-3% vs yesterday", tone: "warning" },
];

export const mockCopilotStatus: CopilotStatusViewModel = {
  loadsMonitored: 28,
  activeAlerts: 4,
  lastCheckLabel: "12s ago",
};

export const mockPlantsMini: PlantMiniViewModel[] = [
  { id: "plant-1", name: "North Yard", tone: "warning", queueCount: 6, cementPct: 42 },
  { id: "plant-2", name: "River Batch", tone: "success", queueCount: 3, cementPct: 78 },
  { id: "plant-3", name: "South Gate", tone: "info", queueCount: 2, cementPct: 61 },
];

export const mockFleetSummary: FleetSummaryViewModel = {
  total: 22,
  enRoute: 12,
  loading: 4,
  atPlant: 3,
  idle: 2,
  down: 1,
};

/* ------------------------------------------------------------------ */
/*  Plant capacity strip                                               */
/* ------------------------------------------------------------------ */

const mockPlantCapacity: PlantCapacityViewModel[] = [
  {
    plantId: "plant-north",
    plantName: "North Yard",
    slots: [
      { hourLabel: "10 AM", loadCount: 6, capacity: 5, level: "over_committed", tone: "danger", isCurrent: false },
      { hourLabel: "11 AM", loadCount: 4, capacity: 5, level: "near_capacity", tone: "warning", isCurrent: false },
      { hourLabel: "12 PM", loadCount: 2, capacity: 5, level: "available", tone: "success", isCurrent: false },
    ],
  },
  {
    plantId: "plant-river",
    plantName: "River Batch",
    slots: [
      { hourLabel: "10 AM", loadCount: 3, capacity: 6, level: "available", tone: "success", isCurrent: false },
      { hourLabel: "11 AM", loadCount: 2, capacity: 6, level: "available", tone: "success", isCurrent: false },
      { hourLabel: "12 PM", loadCount: 1, capacity: 6, level: "available", tone: "success", isCurrent: false },
    ],
  },
  {
    plantId: "plant-south",
    plantName: "South Gate",
    slots: [
      { hourLabel: "10 AM", loadCount: 4, capacity: 4, level: "near_capacity", tone: "warning", isCurrent: false },
      { hourLabel: "11 AM", loadCount: 2, capacity: 4, level: "available", tone: "success", isCurrent: false },
      { hourLabel: "12 PM", loadCount: 1, capacity: 4, level: "available", tone: "success", isCurrent: false },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Plant dashboard mock data (North Yard)                             */
/* ------------------------------------------------------------------ */

const mockLanes: LaneViewModel[] = [
  { laneNumber: 1, status: "active", currentCycleTimeMin: 7.2, tone: "success" },
  { laneNumber: 2, status: "active", currentCycleTimeMin: 8.5, tone: "info" },
  { laneNumber: 3, status: "down", currentCycleTimeMin: null, tone: "danger" },
];

const mockSilos: SiloViewModel[] = [
  { id: "silo-cement", materialName: "Cement", fillPct: 42, tonsRemaining: 84, burnRateTonsPerHr: 12, runwayHours: 7, tone: "warning" },
  { id: "silo-flyash", materialName: "Fly Ash", fillPct: 68, tonsRemaining: 34, burnRateTonsPerHr: 4, runwayHours: 8.5, tone: "info" },
  { id: "silo-coarse", materialName: "Coarse Aggregate", fillPct: 81, tonsRemaining: 405, burnRateTonsPerHr: 30, runwayHours: 13.5, tone: "success" },
  { id: "silo-fine", materialName: "Fine Aggregate", fillPct: 55, tonsRemaining: 220, burnRateTonsPerHr: 22, runwayHours: 10, tone: "info" },
  { id: "silo-admix", materialName: "Admixture", fillPct: 23, tonsRemaining: 1.2, burnRateTonsPerHr: 0.3, runwayHours: 4, tone: "danger" },
];

const mockTurnTimeEntries: TurnTimeEntryViewModel[] = [
  { id: "tt-1", truckCode: "T-214", arrivalTime: "9:02 AM", queueWaitMin: 4, batchMin: 7, departLagMin: 2, totalTurnMin: 13, tone: "success" },
  { id: "tt-2", truckCode: "T-118", arrivalTime: "9:18 AM", queueWaitMin: 11, batchMin: 8, departLagMin: 3, totalTurnMin: 22, tone: "warning" },
  { id: "tt-3", truckCode: "T-307", arrivalTime: "9:26 AM", queueWaitMin: 6, batchMin: 7, departLagMin: 1, totalTurnMin: 14, tone: "success" },
  { id: "tt-4", truckCode: "T-275", arrivalTime: "9:33 AM", queueWaitMin: 14, batchMin: 9, departLagMin: 4, totalTurnMin: 27, tone: "danger" },
  { id: "tt-5", truckCode: "T-440", arrivalTime: "9:41 AM", queueWaitMin: 8, batchMin: 7, departLagMin: 2, totalTurnMin: 17, tone: "info" },
  { id: "tt-6", truckCode: "T-188", arrivalTime: "9:48 AM", queueWaitMin: 5, batchMin: 8, departLagMin: 1, totalTurnMin: 14, tone: "success" },
  { id: "tt-7", truckCode: "T-611", arrivalTime: "9:55 AM", queueWaitMin: 10, batchMin: 7, departLagMin: 3, totalTurnMin: 20, tone: "warning" },
  { id: "tt-8", truckCode: "T-501", arrivalTime: "10:02 AM", queueWaitMin: 12, batchMin: 9, departLagMin: 5, totalTurnMin: 26, tone: "danger" },
  { id: "tt-9", truckCode: "T-129", arrivalTime: "10:08 AM", queueWaitMin: 3, batchMin: 7, departLagMin: 1, totalTurnMin: 11, tone: "success" },
  { id: "tt-10", truckCode: "T-312", arrivalTime: "10:14 AM", queueWaitMin: 7, batchMin: 8, departLagMin: 2, totalTurnMin: 17, tone: "info" },
];

const mockPlantSuggestions: SuggestionViewModel[] = [
  mockSuggestions[0],
  {
    id: "cop-plant-1",
    title: "Admixture silo below threshold",
    category: "Plant material",
    priorityTone: "danger",
    projectCode: "",
    reasoning: "Admixture runway is under 5 hours at current burn rate. Delivery lead time is 6 hours.",
    impact: "Risk of batching interruption for all specialty mixes after 2 PM.",
    recommendedAction: "Trigger emergency admixture delivery or reroute specialty work to River Batch.",
    confidence: 0.88,
    confidenceLabel: "88%",
    relatedEntities: { plantIds: ["plant-1"] },
    dispatcherResponse: "pending",
  },
  {
    id: "cop-plant-2",
    title: "Cement fill dropping below 50%",
    category: "Plant material",
    priorityTone: "warning",
    projectCode: "",
    reasoning: "At current throughput, cement silo will reach 25% by end of shift without a refill.",
    impact: "Throughput may need to be throttled if replenishment is delayed.",
    recommendedAction: "Confirm bulk delivery ETA or reduce batch cadence after 1 PM.",
    confidence: 0.74,
    confidenceLabel: "74%",
    relatedEntities: { plantIds: ["plant-1"] },
    dispatcherResponse: "pending",
  },
  mockSuggestions[1],
];

/* Extended capacity slots (8 hours for dashboard view) */
const mockNorthYardCapacity8hr = [
  { hourLabel: "10 AM", loadCount: 6, capacity: 5, level: "over_committed" as const, tone: "danger" as const, isCurrent: false },
  { hourLabel: "11 AM", loadCount: 4, capacity: 5, level: "near_capacity" as const, tone: "warning" as const, isCurrent: false },
  { hourLabel: "12 PM", loadCount: 2, capacity: 5, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "1 PM", loadCount: 3, capacity: 5, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "2 PM", loadCount: 1, capacity: 5, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "3 PM", loadCount: 0, capacity: 5, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "4 PM", loadCount: 0, capacity: 5, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "5 PM", loadCount: 0, capacity: 5, level: "available" as const, tone: "success" as const, isCurrent: false },
];

const mockRiverBatchCapacity8hr = [
  { hourLabel: "10 AM", loadCount: 3, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "11 AM", loadCount: 2, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "12 PM", loadCount: 4, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "1 PM", loadCount: 5, capacity: 6, level: "near_capacity" as const, tone: "warning" as const, isCurrent: false },
  { hourLabel: "2 PM", loadCount: 3, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "3 PM", loadCount: 1, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "4 PM", loadCount: 0, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "5 PM", loadCount: 0, capacity: 6, level: "available" as const, tone: "success" as const, isCurrent: false },
];

const mockSouthGateCapacity8hr = [
  { hourLabel: "10 AM", loadCount: 4, capacity: 4, level: "near_capacity" as const, tone: "warning" as const, isCurrent: false },
  { hourLabel: "11 AM", loadCount: 2, capacity: 4, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "12 PM", loadCount: 1, capacity: 4, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "1 PM", loadCount: 3, capacity: 4, level: "near_capacity" as const, tone: "warning" as const, isCurrent: false },
  { hourLabel: "2 PM", loadCount: 2, capacity: 4, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "3 PM", loadCount: 1, capacity: 4, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "4 PM", loadCount: 0, capacity: 4, level: "available" as const, tone: "success" as const, isCurrent: false },
  { hourLabel: "5 PM", loadCount: 0, capacity: 4, level: "available" as const, tone: "success" as const, isCurrent: false },
];

/* Silos for River Batch and South Gate */
const mockRiverBatchSilos: SiloViewModel[] = [
  { id: "rb-silo-cement", materialName: "Cement", fillPct: 78, tonsRemaining: 156, burnRateTonsPerHr: 14, runwayHours: 11.1, tone: "success" },
  { id: "rb-silo-flyash", materialName: "Fly Ash", fillPct: 82, tonsRemaining: 41, burnRateTonsPerHr: 5, runwayHours: 8.2, tone: "success" },
  { id: "rb-silo-coarse", materialName: "Coarse Aggregate", fillPct: 91, tonsRemaining: 455, burnRateTonsPerHr: 32, runwayHours: 14.2, tone: "success" },
  { id: "rb-silo-fine", materialName: "Fine Aggregate", fillPct: 72, tonsRemaining: 288, burnRateTonsPerHr: 24, runwayHours: 12, tone: "success" },
  { id: "rb-silo-admix", materialName: "Admixture", fillPct: 65, tonsRemaining: 3.2, burnRateTonsPerHr: 0.4, runwayHours: 8, tone: "info" },
];

const mockSouthGateSilos: SiloViewModel[] = [
  { id: "sg-silo-cement", materialName: "Cement", fillPct: 61, tonsRemaining: 122, burnRateTonsPerHr: 11, runwayHours: 11.1, tone: "info" },
  { id: "sg-silo-flyash", materialName: "Fly Ash", fillPct: 44, tonsRemaining: 22, burnRateTonsPerHr: 3.5, runwayHours: 6.3, tone: "warning" },
  { id: "sg-silo-coarse", materialName: "Coarse Aggregate", fillPct: 73, tonsRemaining: 365, burnRateTonsPerHr: 28, runwayHours: 13, tone: "success" },
  { id: "sg-silo-fine", materialName: "Fine Aggregate", fillPct: 59, tonsRemaining: 236, burnRateTonsPerHr: 20, runwayHours: 11.8, tone: "info" },
  { id: "sg-silo-admix", materialName: "Admixture", fillPct: 51, tonsRemaining: 2.5, burnRateTonsPerHr: 0.3, runwayHours: 8.3, tone: "info" },
];

/* Turn time and lane data for River Batch */
const mockRiverBatchLanes: LaneViewModel[] = [
  { laneNumber: 1, status: "active", currentCycleTimeMin: 6.8, tone: "success" },
  { laneNumber: 2, status: "active", currentCycleTimeMin: 7.1, tone: "success" },
  { laneNumber: 3, status: "active", currentCycleTimeMin: 7.4, tone: "info" },
];

const mockRiverBatchTurnTimes: TurnTimeEntryViewModel[] = [
  { id: "rb-tt-1", truckCode: "T-307", arrivalTime: "9:05 AM", queueWaitMin: 3, batchMin: 7, departLagMin: 1, totalTurnMin: 11, tone: "success" },
  { id: "rb-tt-2", truckCode: "T-275", arrivalTime: "9:22 AM", queueWaitMin: 4, batchMin: 6, departLagMin: 2, totalTurnMin: 12, tone: "success" },
  { id: "rb-tt-3", truckCode: "T-312", arrivalTime: "9:38 AM", queueWaitMin: 5, batchMin: 7, departLagMin: 2, totalTurnMin: 14, tone: "success" },
  { id: "rb-tt-4", truckCode: "T-611", arrivalTime: "9:51 AM", queueWaitMin: 3, batchMin: 7, departLagMin: 1, totalTurnMin: 11, tone: "success" },
  { id: "rb-tt-5", truckCode: "T-440", arrivalTime: "10:04 AM", queueWaitMin: 6, batchMin: 7, departLagMin: 2, totalTurnMin: 15, tone: "info" },
];

/* Turn time and lane data for South Gate */
const mockSouthGateLanes: LaneViewModel[] = [
  { laneNumber: 1, status: "active", currentCycleTimeMin: 8.1, tone: "info" },
  { laneNumber: 2, status: "active", currentCycleTimeMin: 7.9, tone: "info" },
];

const mockSouthGateTurnTimes: TurnTimeEntryViewModel[] = [
  { id: "sg-tt-1", truckCode: "T-129", arrivalTime: "9:10 AM", queueWaitMin: 5, batchMin: 8, departLagMin: 2, totalTurnMin: 15, tone: "info" },
  { id: "sg-tt-2", truckCode: "T-501", arrivalTime: "9:28 AM", queueWaitMin: 4, batchMin: 8, departLagMin: 1, totalTurnMin: 13, tone: "success" },
  { id: "sg-tt-3", truckCode: "T-188", arrivalTime: "9:44 AM", queueWaitMin: 7, batchMin: 8, departLagMin: 3, totalTurnMin: 18, tone: "warning" },
  { id: "sg-tt-4", truckCode: "T-214", arrivalTime: "10:01 AM", queueWaitMin: 3, batchMin: 7, departLagMin: 2, totalTurnMin: 12, tone: "success" },
];

/** Plant dashboards keyed by plant ID for route-based lookup. */
export const mockPlantDashboards: Record<string, PlantDashboardViewModel> = {
  "plant-1": {
    plant: mockPlants[0],
    lanesUp: 2,
    lanesTotal: 3,
    batchesToday: 34,
    avgCycleTimeMin: 7.8,
    utilizationPct: 72,
    yardsBatchedToday: 312,
    avgTurnTimeMin: 18.1,
    worstTurnTimeEntry: mockTurnTimeEntries[3], // T-275 at 27 min
    lanes: mockLanes,
    silos: mockSilos,
    turnTimeEntries: mockTurnTimeEntries,
    suggestions: mockPlantSuggestions,
    capacity: mockNorthYardCapacity8hr,
  },
  "plant-2": {
    plant: mockPlants[1],
    lanesUp: 3,
    lanesTotal: 3,
    batchesToday: 41,
    avgCycleTimeMin: 7.1,
    utilizationPct: 88,
    yardsBatchedToday: 378,
    avgTurnTimeMin: 12.6,
    worstTurnTimeEntry: mockRiverBatchTurnTimes[4], // T-440 at 15 min
    lanes: mockRiverBatchLanes,
    silos: mockRiverBatchSilos,
    turnTimeEntries: mockRiverBatchTurnTimes,
    suggestions: [],
    capacity: mockRiverBatchCapacity8hr,
  },
  "plant-3": {
    plant: mockPlants[2],
    lanesUp: 2,
    lanesTotal: 2,
    batchesToday: 28,
    avgCycleTimeMin: 8.0,
    utilizationPct: 81,
    yardsBatchedToday: 224,
    avgTurnTimeMin: 14.5,
    worstTurnTimeEntry: mockSouthGateTurnTimes[2], // T-188 at 18 min
    lanes: mockSouthGateLanes,
    silos: mockSouthGateSilos,
    turnTimeEntries: mockSouthGateTurnTimes,
    suggestions: [mockSuggestions[2]], // mix-sensitive hold
    capacity: mockSouthGateCapacity8hr,
  },
};

/* ------------------------------------------------------------------ */
/*  Plant ops listing cards                                            */
/* ------------------------------------------------------------------ */

export const mockPlantOpsCards: PlantOpsCardViewModel[] = [
  {
    plant: mockPlants[0],
    lanesUp: 2,
    lanesTotal: 3,
    utilizationPct: 72,
    throughputYdHr: 92,
    avgTurnTimeMin: 18.1,
    trucksOnYard: 6,
    silos: mockSilos,
    capacity: mockPlantCapacity[0].slots,
    suggestions: [mockPlantSuggestions[1], mockPlantSuggestions[2]], // admixture + cement alerts
  },
  {
    plant: mockPlants[1],
    lanesUp: 3,
    lanesTotal: 3,
    utilizationPct: 88,
    throughputYdHr: 126,
    avgTurnTimeMin: 12.4,
    trucksOnYard: 3,
    silos: mockRiverBatchSilos,
    capacity: mockPlantCapacity[1].slots,
    suggestions: [],
  },
  {
    plant: mockPlants[2],
    lanesUp: 2,
    lanesTotal: 2,
    utilizationPct: 81,
    throughputYdHr: 104,
    avgTurnTimeMin: 14.7,
    trucksOnYard: 2,
    silos: mockSouthGateSilos,
    capacity: mockPlantCapacity[2].slots,
    suggestions: [],
  },
];

/* ------------------------------------------------------------------ */
/*  Copilot page mock data                                             */
/* ------------------------------------------------------------------ */

export const mockCopilotMetrics: CopilotMetricsViewModel = {
  totalSuggestions: 47,
  pending: 3,
  accepted: 29,
  modified: 8,
  ignored: 7,
  adoptionRate: 0.66,
  overrideRate: 0.22,
};

export const mockDecisionLog: DecisionLogEntryViewModel[] = [
  { id: "dl-1", title: "Reroute Truck 501 via I-90 to avoid backup", type: "eta_slipping", severity: "warning", tone: "warning", dispatcherResponse: "accepted", modification: null, respondedAt: "Today 9:41 AM", confidenceLabel: "88%" },
  { id: "dl-2", title: "Swap Truck 118 onto J-2041 after unload", type: "ticket_reassignment", severity: "critical", tone: "danger", dispatcherResponse: "modified", modification: "Used Truck 214 instead — closer to site", respondedAt: "Today 9:38 AM", confidenceLabel: "91%" },
  { id: "dl-3", title: "Hold River Batch queue for 10 min", type: "schedule_optimization", severity: "info", tone: "info", dispatcherResponse: "accepted", modification: null, respondedAt: "Today 9:22 AM", confidenceLabel: "82%" },
  { id: "dl-4", title: "Alert: South Gate cement silo below 20%", type: "plant_material_low", severity: "critical", tone: "danger", dispatcherResponse: "accepted", modification: null, respondedAt: "Today 9:14 AM", confidenceLabel: "94%" },
  { id: "dl-5", title: "Reassign idle Truck 305 to J-1987", type: "truck_idle_alert", severity: "info", tone: "info", dispatcherResponse: "ignored", modification: null, respondedAt: "Today 9:02 AM", confidenceLabel: "72%" },
  { id: "dl-6", title: "Drum-time risk on TK-4811", type: "drum_time_warning", severity: "critical", tone: "danger", dispatcherResponse: "accepted", modification: null, respondedAt: "Today 8:47 AM", confidenceLabel: "89%" },
  { id: "dl-7", title: "Move Truck 129 from South Gate to North Yard", type: "ticket_reassignment", severity: "warning", tone: "warning", dispatcherResponse: "ignored", modification: null, respondedAt: "Today 8:31 AM", confidenceLabel: "68%" },
  { id: "dl-8", title: "Delay Load 03 by 8 min for queue clearance", type: "schedule_optimization", severity: "info", tone: "info", dispatcherResponse: "modified", modification: "Delayed by 12 min instead — site not ready", respondedAt: "Today 8:18 AM", confidenceLabel: "79%" },
];
