import type {
  ActivityItemViewModel,
  AttentionItemViewModel,
  CopilotMetricsViewModel,
  CopilotStatusViewModel,
  DecisionLogEntryViewModel,
  DispatchJobViewModel,
  DriverAssignmentViewModel,
  DriverProfileViewModel,
  EnrichedMetricViewModel,
  FleetPulseSegment,
  FleetSidebarSummaryViewModel,
  FleetSidebarTruckViewModel,
  FleetSummaryViewModel,
  JobViewModel,
  LaneViewModel,
  MetricCardViewModel,
  PlantCapacityViewModel,
  PlantCoverageViewModel,
  PlantDashboardViewModel,
  PlantMiniViewModel,
  PlantOpsCardViewModel,
  PlantViewModel,
  QuickLinkViewModel,
  ScheduleDaySummaryViewModel,
  ShiftContextViewModel,
  SiloViewModel,
  SuggestionViewModel,
  TimelineTicketViewModel,
  TruckViewModel,
  TenantSettingsViewModel,
  TurnTimeEntryViewModel,
  UiTone,
} from "@dcop/types";

export const MOCK_TENANT = { name: "Chicago Central", workspace: "Dcop demo tenant" };
export const MOCK_DATE_LABEL = "Thursday, March 12";

export const mockJobs: JobViewModel[] = [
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
  { id: "plant-2", name: "River Batch", status: "online", tone: "success", throughputLabel: "126 yd/hr", queueLabel: "3 trucks", note: "Best overflow option for standard-set jobs." },
  { id: "plant-3", name: "South Gate", status: "online", tone: "info", throughputLabel: "104 yd/hr", queueLabel: "2 trucks", note: "Stable for specialty work as long as queue time stays contained." },
];

export const mockFleet: TruckViewModel[] = [
  { id: "truck-214", name: "Truck 214", driverName: "M. Ortega", status: "en_route", tone: "info", locationLabel: "I-90 east of Austin", etaLabel: "ETA 10:03 AM Meadow Tower", assignedJobCode: "J-2041", drumTimeMin: 37, speed: 11 },
  { id: "truck-118", name: "Truck 118", driverName: "K. Patino", status: "loading", tone: "warning", locationLabel: "North Yard chute 2", etaLabel: "Batch release 10:11 AM", assignedJobCode: "J-2041", drumTimeMin: 0, speed: 0 },
  { id: "truck-307", name: "Truck 307", driverName: "R. Mills", status: "at_plant", tone: "success", locationLabel: "River Batch ready line", etaLabel: "Awaiting dispatch release", assignedJobCode: "J-1987", drumTimeMin: 0, speed: 0 },
  { id: "truck-501", name: "Truck 501", driverName: "D. Hsu", status: "at_plant", tone: "warning", locationLabel: "South Gate staging lane", etaLabel: "Hold for mix confirmation", assignedJobCode: "J-2058", drumTimeMin: 0, speed: 0 },
];

export const mockSuggestions: SuggestionViewModel[] = [
  {
    id: "cop-1",
    title: "Reassign Truck 214 after unload",
    category: "Truck reassignment",
    priorityTone: "danger",
    jobCode: "J-2041",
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
    jobCode: "J-1987",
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
    jobCode: "J-2058",
    reasoning: "The footing mix stays viable only if South Gate queue time remains controlled.",
    impact: "Protects the spec while limiting schedule slip to a manageable window.",
    recommendedAction: "Approve or hold the second load after the first truck clears the plant queue.",
    confidence: 0.84,
    confidenceLabel: "84%",
    relatedEntities: { plantIds: ["plant-3"], ticketIds: ["ld-4844"] },
    dispatcherResponse: "pending",
  },
];

export const mockActivity: ActivityItemViewModel[] = [
  { id: "act-1", title: "North Yard queue increased", detail: "Batch queue crossed 18 minutes after lane maintenance began.", time: "9:26 AM" },
  { id: "act-2", title: "Truck 118 completed washout", detail: "Vehicle is back in the yard but behind the ideal release cadence.", time: "9:41 AM" },
  { id: "act-3", title: "Traffic variance updated", detail: "Inbound corridor to West Loop widened by 7 minutes.", time: "9:48 AM" },
];

export const mockOverviewMetrics: MetricCardViewModel[] = [
  { label: "Jobs today", value: "14", helper: "Customer commitments are spread across three plants.", tone: "info" },
  { label: "Active loads", value: "28", helper: "Several loads are already in-flight this hour.", tone: "info" },
  { label: "Pending approvals", value: "3", helper: "These recommendations could prevent the highest-risk slips.", tone: "danger" },
  { label: "Plants under watch", value: "2", helper: "North Yard and South Gate both need active attention.", tone: "warning" },
];

export const mockDispatchMetrics: MetricCardViewModel[] = [
  { label: "Active jobs", value: "9", helper: "Four jobs are moving right now.", tone: "info" },
  { label: "At-risk jobs", value: "2", helper: "Both need a dispatcher decision inside 20 minutes.", tone: "danger" },
  { label: "Available trucks", value: "8", helper: "Enough capacity exists if dispatch rebalances quickly.", tone: "warning" },
  { label: "Pending AI actions", value: "3", helper: "All recommendations are tied to real timing risk.", tone: "danger" },
];

export const mockQuickLinks: QuickLinkViewModel[] = [
  { id: "dispatch", label: "Open dispatch board", description: "Review active jobs, load timing, and inline AI flags.", href: "/dispatch" },
  { id: "jobs", label: "Review jobs", description: "Inspect customer commitments, mixes, and load plans.", href: "/jobs" },
  { id: "copilot", label: "Open copilot inbox", description: "Approve or edit high-impact recommendations.", href: "/copilot" },
];

export const mockAttentionItems: AttentionItemViewModel[] = [
  { id: "attn-1", tone: "danger", title: "J-2041 slipping", detail: "Reassign Truck 214 before crane window closes", source: "job", href: "/dispatch", urgencyLabel: "8 min to act" },
  { id: "attn-2", tone: "warning", title: "J-2058 queue risk", detail: "Hold routing until South Gate clears", source: "job", href: "/dispatch", urgencyLabel: "20 min" },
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
  { label: "Jobs today", value: "14", delta: "+2 since 10 AM", tone: "info" },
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
/*  Dispatch page mock data                                           */
/* ------------------------------------------------------------------ */

export const mockDispatchJobs: DispatchJobViewModel[] = [
  {
    id: "job-2041",
    code: "J-2041",
    customerName: "Summit Structural",
    siteAddress: "Meadow Tower Core",
    priority: "danger",
    stageLabel: "At risk",
    urgencyLabel: "8 min",
    timeGroup: "now",
    orders: [
      {
        id: "do-101",
        code: "DO-101",
        orderType: "standard",
        mixDescription: "5K pump, 1% accelerator",
        windowLabel: "10:00–11:20 AM",
        totalYd: 30,
        deliveredYd: 0,
        plantName: "North Yard",
        plantId: "plant-1",
        tone: "danger",
        releasedAt: null,
        heldAt: null,
        remainingYd: 30,
        inPipelineYd: 30,
        dispatchState: "needs_truck",
        dispatchBlockReason: null,
        nextLoad: null,
        tickets: [
          { id: "tk-4829", code: "#4829", stage: "in_transit", tone: "info", truckName: "T-214", truckId: "truck-214", quantityYd: 10, outcomeType: null, responsibility: null, metricLabel: "ETA 10:03" },
          { id: "tk-4831", code: "#4831", stage: "loading", tone: "warning", truckName: "T-118", truckId: "truck-118", quantityYd: 10, outcomeType: null, responsibility: null, metricLabel: "Drum 0m" },
          { id: "tk-4834", code: "#4834", stage: "queued", tone: "danger", truckName: null, truckId: null, quantityYd: 10, outcomeType: null, responsibility: null, metricLabel: "Needs truck" },
        ],
      },
    ],
    suggestions: [mockSuggestions[0]],
  },
  {
    id: "job-2058",
    code: "J-2058",
    customerName: "River Bend Builders",
    siteAddress: "West Loop Footings",
    priority: "warning",
    stageLabel: "Watch",
    urgencyLabel: "20 min",
    timeGroup: "now",
    orders: [
      {
        id: "do-201",
        code: "DO-201",
        orderType: "standard",
        mixDescription: "6K footing, low-temp set",
        windowLabel: "10:40–11:10 AM",
        totalYd: 16,
        deliveredYd: 0,
        plantName: "South Gate",
        plantId: "plant-3",
        tone: "warning",
        releasedAt: null,
        heldAt: null,
        remainingYd: 16,
        inPipelineYd: 16,
        dispatchState: "covered",
        dispatchBlockReason: null,
        nextLoad: null,
        tickets: [
          { id: "tk-4840", code: "#4840", stage: "at_plant", tone: "neutral", truckName: "T-129", truckId: "truck-129", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "Queue pos 3" },
          { id: "tk-4844", code: "#4844", stage: "queued", tone: "warning", truckName: "T-501", truckId: "truck-501", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "Held" },
        ],
      },
    ],
    suggestions: [mockSuggestions[2]],
  },
  {
    id: "job-1987",
    code: "J-1987",
    customerName: "Parkline Development",
    siteAddress: "Parkline Deck Pour",
    priority: "info",
    stageLabel: "Active",
    timeGroup: "now",
    orders: [
      {
        id: "do-150",
        code: "DO-150",
        orderType: "standard",
        mixDescription: "4K deck, standard set",
        windowLabel: "9:30–11:00 AM",
        totalYd: 24,
        deliveredYd: 8,
        plantName: "River Batch",
        plantId: "plant-2",
        tone: "info",
        releasedAt: null,
        heldAt: null,
        remainingYd: 16,
        inPipelineYd: 24,
        dispatchState: "covered",
        dispatchBlockReason: null,
        nextLoad: null,
        tickets: [
          { id: "tk-4810", code: "#4810", stage: "pouring", tone: "success", truckName: "T-307", truckId: "truck-307", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "On site 12m" },
          { id: "tk-4815", code: "#4815", stage: "in_transit", tone: "info", truckName: "T-275", truckId: "truck-275", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "ETA 10:18" },
          { id: "tk-4820", code: "#4820", stage: "queued", tone: "neutral", truckName: "T-312", truckId: "truck-312", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "11:00 AM" },
        ],
      },
    ],
    suggestions: [mockSuggestions[1]],
  },
  {
    id: "job-2002",
    code: "J-2002",
    customerName: "Lakeside Concrete",
    siteAddress: "Lakeside Garage Ramp",
    priority: "success",
    stageLabel: "On track",
    timeGroup: "next_hour",
    orders: [
      {
        id: "do-301",
        code: "DO-301",
        orderType: "standard",
        mixDescription: "4K wall, standard set",
        windowLabel: "12:00–1:10 PM",
        totalYd: 16,
        deliveredYd: 0,
        plantName: "River Batch",
        plantId: "plant-2",
        tone: "success",
        releasedAt: null,
        heldAt: null,
        remainingYd: 16,
        inPipelineYd: 16,
        dispatchState: "covered",
        dispatchBlockReason: null,
        nextLoad: null,
        tickets: [
          { id: "tk-4850", code: "#4850", stage: "queued", tone: "neutral", truckName: "T-275", truckId: "truck-275", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "11:40 AM" },
          { id: "tk-4854", code: "#4854", stage: "queued", tone: "neutral", truckName: "T-312", truckId: "truck-312", quantityYd: 8, outcomeType: null, responsibility: null, metricLabel: "12:02 PM" },
        ],
      },
    ],
    suggestions: [],
  },
  {
    id: "job-2015",
    code: "J-2015",
    customerName: "Metro School Works",
    siteAddress: "Benton Elementary",
    priority: "info",
    stageLabel: "Scheduled",
    timeGroup: "next_hour",
    orders: [
      {
        id: "do-401",
        code: "DO-401",
        orderType: "standard",
        mixDescription: "3.5K exterior flatwork",
        windowLabel: "1:10–1:50 PM",
        totalYd: 7,
        deliveredYd: 0,
        plantName: "South Gate",
        plantId: "plant-3",
        tone: "info",
        releasedAt: null,
        heldAt: null,
        remainingYd: 7,
        inPipelineYd: 7,
        dispatchState: "covered",
        dispatchBlockReason: null,
        nextLoad: null,
        tickets: [
          { id: "tk-4861", code: "#4861", stage: "queued", tone: "neutral", truckName: "T-188", truckId: "truck-188", quantityYd: 7, outcomeType: null, responsibility: null, metricLabel: "12:52 PM" },
        ],
      },
    ],
    suggestions: [],
  },
  {
    id: "job-1964",
    code: "J-1964",
    customerName: "Harbor Utilities",
    siteAddress: "Harbor Service Pads",
    priority: "success",
    stageLabel: "On track",
    timeGroup: "later",
    orders: [
      {
        id: "do-501",
        code: "DO-501",
        orderType: "standard",
        mixDescription: "5K utility pad mix",
        windowLabel: "2:00–2:50 PM",
        totalYd: 18,
        deliveredYd: 0,
        plantName: "River Batch",
        plantId: "plant-2",
        tone: "success",
        releasedAt: null,
        heldAt: null,
        remainingYd: 18,
        inPipelineYd: 18,
        dispatchState: "needs_truck",
        dispatchBlockReason: null,
        nextLoad: null,
        tickets: [
          { id: "tk-4870", code: "#4870", stage: "queued", tone: "neutral", truckName: "T-611", truckId: "truck-611", quantityYd: 9, outcomeType: null, responsibility: null, metricLabel: "1:40 PM" },
          { id: "tk-4875", code: "#4875", stage: "queued", tone: "neutral", truckName: null, truckId: null, quantityYd: 9, outcomeType: null, responsibility: null, metricLabel: "Needs truck" },
        ],
      },
    ],
    suggestions: [],
  },
];

export const mockFleetSidebar: FleetSidebarTruckViewModel[] = [
  // Available / Idle
  { id: "truck-440", name: "T-440", driverInitial: "J.L.", driverName: "JL Lopez", driverId: "drv-1", stage: "idle", tone: "warning", statusLabel: "Available", assignedJobCode: null, homePlantId: "plant-1", homePlantName: "North Yard", assignedPlantId: null, assignedPlantName: null, currentTicketCode: null, locationLabel: "Staged at North Yard", metricLabel: "Idle 22m", speedLabel: "Stopped", lastGpsUpdateLabel: "2 min ago", lat: 41.8895, lng: -87.6489, heading: 0, plantLabel: "North Yard", plantLat: 41.8895, plantLng: -87.6489, destinationLabel: null, destinationAddressLabel: null, destinationLat: null, destinationLng: null },
  { id: "truck-612", name: "T-612", driverInitial: "S.K.", driverName: null, driverId: null, stage: "idle", tone: "warning", statusLabel: "Available", assignedJobCode: null, homePlantId: "plant-2", homePlantName: "River Batch", assignedPlantId: null, assignedPlantName: null, currentTicketCode: null, locationLabel: "Staged at River Batch", metricLabel: "Idle 8m", speedLabel: "Stopped", lastGpsUpdateLabel: "Just now", lat: 41.9041, lng: -87.6602, heading: 0, plantLabel: "River Batch", plantLat: 41.9041, plantLng: -87.6602, destinationLabel: null, destinationAddressLabel: null, destinationLat: null, destinationLng: null },
  // En route
  { id: "truck-214", name: "T-214", driverInitial: "M.O.", driverName: "MO Ortiz", driverId: "drv-3", stage: "in_transit", tone: "info", statusLabel: "En route", assignedJobCode: "J-2041", homePlantId: "plant-1", homePlantName: "North Yard", assignedPlantId: "plant-1", assignedPlantName: "North Yard", currentTicketCode: "#4829", locationLabel: "En route to J-2041", metricLabel: "ETA 10:03", speedLabel: "31 mph", lastGpsUpdateLabel: "1 min ago", lat: 41.8928, lng: -87.6326, heading: 108, plantLabel: "North Yard", plantLat: 41.8895, plantLng: -87.6489, destinationLabel: "J-2041", destinationAddressLabel: "Meadow Tower Core", destinationLat: 41.881, destinationLng: -87.624, dotWarning: true },
  { id: "truck-275", name: "T-275", driverInitial: "A.R.", driverName: "AR Reyes", driverId: "drv-4", stage: "in_transit", tone: "info", statusLabel: "En route", assignedJobCode: "J-1987", homePlantId: "plant-2", homePlantName: "River Batch", assignedPlantId: "plant-2", assignedPlantName: "River Batch", currentTicketCode: "#4850", locationLabel: "En route to J-1987", metricLabel: "ETA 10:18", speedLabel: "27 mph", lastGpsUpdateLabel: "3 min ago", lat: 41.8994, lng: -87.6467, heading: 142, plantLabel: "River Batch", plantLat: 41.9041, plantLng: -87.6602, destinationLabel: "J-1987", destinationAddressLabel: "Parkline Tower Podium", destinationLat: 41.905, destinationLng: -87.648, dotWarning: false },
  // Loading
  { id: "truck-118", name: "T-118", driverInitial: "K.P.", driverName: "KP Patel", driverId: "drv-5", stage: "loading", tone: "success", statusLabel: "Loading", assignedJobCode: "J-2041", homePlantId: "plant-1", homePlantName: "North Yard", assignedPlantId: "plant-1", assignedPlantName: "North Yard", currentTicketCode: "#4831", locationLabel: "At North Yard", metricLabel: "Drum 0m", speedLabel: "Stopped", lastGpsUpdateLabel: "Just now", lat: 41.8898, lng: -87.6485, heading: 0, plantLabel: "North Yard", plantLat: 41.8895, plantLng: -87.6489, destinationLabel: "J-2041", destinationAddressLabel: "Meadow Tower Core", destinationLat: 41.881, destinationLng: -87.624, dotWarning: false },
  // At plant
  { id: "truck-129", name: "T-129", driverInitial: "P.V.", driverName: "PV Vasquez", driverId: "drv-6", stage: "at_plant", tone: "neutral", statusLabel: "At plant", assignedJobCode: "J-2058", homePlantId: "plant-3", homePlantName: "South Gate", assignedPlantId: "plant-3", assignedPlantName: "South Gate", currentTicketCode: "#4840", locationLabel: "At South Gate", metricLabel: "Queue 3", speedLabel: "Stopped", lastGpsUpdateLabel: "2 min ago", lat: 41.8728, lng: -87.6385, heading: 0, plantLabel: "South Gate", plantLat: 41.8728, plantLng: -87.6385, destinationLabel: "J-2058", destinationAddressLabel: "West Loop Footings", destinationLat: 41.8793, destinationLng: -87.6291, dotWarning: false },
  { id: "truck-501", name: "T-501", driverInitial: "D.H.", driverName: null, driverId: null, stage: "at_plant", tone: "neutral", statusLabel: "At plant", assignedJobCode: "J-2058", homePlantId: "plant-3", homePlantName: "South Gate", assignedPlantId: "plant-3", assignedPlantName: "South Gate", currentTicketCode: null, locationLabel: "At South Gate", metricLabel: "Held", speedLabel: "Stopped", lastGpsUpdateLabel: "4 min ago", lat: 41.8732, lng: -87.6388, heading: 0, plantLabel: "South Gate", plantLat: 41.8728, plantLng: -87.6385, destinationLabel: "J-2058", destinationAddressLabel: "West Loop Footings", destinationLat: 41.8793, destinationLng: -87.6291, dotWarning: false },
  { id: "truck-312", name: "T-312", driverInitial: "L.M.", driverName: "LM Martinez", driverId: "drv-8", stage: "at_plant", tone: "neutral", statusLabel: "At plant", assignedJobCode: "J-1987", homePlantId: "plant-2", homePlantName: "River Batch", assignedPlantId: "plant-2", assignedPlantName: "River Batch", currentTicketCode: "#4854", locationLabel: "At River Batch", metricLabel: "Queued", speedLabel: "Stopped", lastGpsUpdateLabel: "1 min ago", lat: 41.9044, lng: -87.6605, heading: 0, plantLabel: "River Batch", plantLat: 41.9041, plantLng: -87.6602, destinationLabel: "J-1987", destinationAddressLabel: "Parkline Tower Podium", destinationLat: 41.905, destinationLng: -87.648, dotWarning: false },
  // At site
  { id: "truck-307", name: "T-307", driverInitial: "R.M.", driverName: "RM Murray", driverId: "drv-9", stage: "at_site", tone: "success", statusLabel: "At site", assignedJobCode: "J-1987", homePlantId: "plant-2", homePlantName: "River Batch", assignedPlantId: "plant-2", assignedPlantName: "River Batch", currentTicketCode: "#4861", locationLabel: "On site for J-1987", metricLabel: "On site 12m", speedLabel: "Stopped", lastGpsUpdateLabel: "Just now", lat: 41.905, lng: -87.648, heading: 0, plantLabel: "River Batch", plantLat: 41.9041, plantLng: -87.6602, destinationLabel: "J-1987", destinationAddressLabel: "Parkline Tower Podium", destinationLat: 41.905, destinationLng: -87.648, dotWarning: true },
  // Returning
  { id: "truck-188", name: "T-188", driverInitial: "C.T.", driverName: "CT Taylor", driverId: "drv-10", stage: "returning", tone: "neutral", statusLabel: "Returning", assignedJobCode: "J-2015", homePlantId: "plant-3", homePlantName: "South Gate", assignedPlantId: "plant-3", assignedPlantName: "South Gate", currentTicketCode: "#4870", locationLabel: "Returning to South Gate", metricLabel: "Return 10:40", speedLabel: "24 mph", lastGpsUpdateLabel: "2 min ago", lat: 41.8761, lng: -87.6352, heading: 224, plantLabel: "South Gate", plantLat: 41.8728, plantLng: -87.6385, destinationLabel: "J-2015", destinationAddressLabel: "Benton Elementary", destinationLat: 41.8844, destinationLng: -87.6248, dotWarning: false },
  { id: "truck-611", name: "T-611", driverInitial: "W.B.", driverName: "WB Brown", driverId: "drv-11", stage: "returning", tone: "neutral", statusLabel: "Returning", assignedJobCode: "J-1964", homePlantId: "plant-2", homePlantName: "River Batch", assignedPlantId: "plant-2", assignedPlantName: "River Batch", currentTicketCode: "#4875", locationLabel: "Returning to River Batch", metricLabel: "Return 10:52", speedLabel: "21 mph", lastGpsUpdateLabel: "5 min ago", lat: 41.8972, lng: -87.6551, heading: 288, plantLabel: "River Batch", plantLat: 41.9041, plantLng: -87.6602, destinationLabel: "J-1964", destinationAddressLabel: "Harbor Service Pads", destinationLat: 41.8866, destinationLng: -87.6434, dotWarning: false },
  // Down
  { id: "truck-099", name: "T-099", driverInitial: "N.F.", driverName: "NF Fisher", driverId: "drv-12", stage: "down", tone: "danger", statusLabel: "Down", assignedJobCode: null, homePlantId: "plant-1", homePlantName: "North Yard", assignedPlantId: null, assignedPlantName: null, currentTicketCode: null, locationLabel: "Out of service", metricLabel: "Mech issue", speedLabel: "Stopped", lastGpsUpdateLabel: "12 min ago", lat: 41.8891, lng: -87.6497, heading: 0, plantLabel: "North Yard", plantLat: 41.8895, plantLng: -87.6489, destinationLabel: null, destinationAddressLabel: null, destinationLat: null, destinationLng: null, dotWarning: false },
];

/* ------------------------------------------------------------------ */
/*  Plant capacity strip                                               */
/* ------------------------------------------------------------------ */

export const mockPlantCapacity: PlantCapacityViewModel[] = [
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
/*  Ticket timeline                                                    */
/* ------------------------------------------------------------------ */

export const mockTimelineTickets: TimelineTicketViewModel[] = [
  { ticketId: "tkt-4829", ticketCode: "#4829", jobCode: "J-2041", stage: "in_transit", tone: "info", minutesFromNow: 3, tooltipLabel: "T-214 → Meadow Tower · ETA 10:03" },
  { ticketId: "tkt-4831", ticketCode: "#4831", jobCode: "J-2041", stage: "loading", tone: "success", minutesFromNow: 8, tooltipLabel: "T-118 → Meadow Tower · Loading" },
  { ticketId: "tkt-4834", ticketCode: "#4834", jobCode: "J-2041", stage: "queued", tone: "neutral", minutesFromNow: 25, tooltipLabel: "#4834 → Meadow Tower · Queued" },
  { ticketId: "tkt-4840", ticketCode: "#4840", jobCode: "J-2058", stage: "at_plant", tone: "neutral", minutesFromNow: 12, tooltipLabel: "T-129 → West Loop · At plant" },
  { ticketId: "tkt-4844", ticketCode: "#4844", jobCode: "J-2058", stage: "queued", tone: "neutral", minutesFromNow: 35, tooltipLabel: "#4844 → West Loop · Queued" },
  { ticketId: "tkt-4850", ticketCode: "#4850", jobCode: "J-1987", stage: "at_site", tone: "success", minutesFromNow: 0, tooltipLabel: "T-307 → Parkline Deck · On site" },
  { ticketId: "tkt-4852", ticketCode: "#4852", jobCode: "J-1987", stage: "in_transit", tone: "info", minutesFromNow: 18, tooltipLabel: "T-275 → Parkline Deck · ETA 10:18" },
  { ticketId: "tkt-4855", ticketCode: "#4855", jobCode: "J-1987", stage: "queued", tone: "neutral", minutesFromNow: 45, tooltipLabel: "#4855 → Parkline Deck · Queued" },
  { ticketId: "tkt-4860", ticketCode: "#4860", jobCode: "J-2002", stage: "queued", tone: "neutral", minutesFromNow: 60, tooltipLabel: "#4860 → Lakeside Ramp · Queued" },
  { ticketId: "tkt-4861", ticketCode: "#4861", jobCode: "J-2002", stage: "queued", tone: "neutral", minutesFromNow: 75, tooltipLabel: "#4861 → Lakeside Ramp · Queued" },
  { ticketId: "tkt-4870", ticketCode: "#4870", jobCode: "J-1964", stage: "queued", tone: "neutral", minutesFromNow: 120, tooltipLabel: "#4870 → Harbor Pads · Queued" },
  { ticketId: "tkt-4875", ticketCode: "#4875", jobCode: "J-1964", stage: "queued", tone: "neutral", minutesFromNow: 140, tooltipLabel: "#4875 → Harbor Pads · Queued" },
];

/* ------------------------------------------------------------------ */
/*  Fleet sidebar summary                                              */
/* ------------------------------------------------------------------ */

export const mockFleetSidebarSummary: FleetSidebarSummaryViewModel = {
  total: 12,
  active: 9,
  idle: 2,
  down: 1,
  dotWarningCount: 2,
};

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
    jobCode: "",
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
    jobCode: "",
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

/** @deprecated Use mockPlantDashboards[plantId] instead. */
export const mockPlantDashboard: PlantDashboardViewModel = mockPlantDashboards["plant-1"];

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

/* ------------------------------------------------------------------ */
/*  Driver schedule mock data (scheduling tool)                        */
/* ------------------------------------------------------------------ */

type MockPlantName = "North Yard" | "River Batch" | "South Gate";
type MockStartTime = "4:00 AM" | "5:00 AM" | "6:00 AM" | "7:00 AM";

export const mockDriverProfiles: DriverProfileViewModel[] = [
  { id: "drv-1",  name: "M. Ortega",   initials: "MO", homePlantId: "plt-1", homePlantName: "North Yard",  defaultStartTime: "05:00", defaultStartTimeLabel: "5:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-2",  name: "K. Patino",   initials: "KP", homePlantId: "plt-1", homePlantName: "North Yard",  defaultStartTime: "06:00", defaultStartTimeLabel: "6:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-3",  name: "C. Torres",   initials: "CT", homePlantId: "plt-3", homePlantName: "South Gate",  defaultStartTime: "05:00", defaultStartTimeLabel: "5:00 AM", hoursRemaining: 1.8, hoursLimit: 11, hosWarning: true },
  { id: "drv-4",  name: "R. Mills",    initials: "RM", homePlantId: "plt-2", homePlantName: "River Batch", defaultStartTime: "05:00", defaultStartTimeLabel: "5:00 AM", hoursRemaining: 1.5, hoursLimit: 11, hosWarning: true },
  { id: "drv-5",  name: "D. Hsu",      initials: "DH", homePlantId: "plt-3", homePlantName: "South Gate",  defaultStartTime: "05:00", defaultStartTimeLabel: "5:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-6",  name: "S. Kim",      initials: "SK", homePlantId: "plt-1", homePlantName: "North Yard",  defaultStartTime: "06:00", defaultStartTimeLabel: "6:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-7",  name: "A. Reyes",    initials: "AR", homePlantId: "plt-2", homePlantName: "River Batch", defaultStartTime: "04:00", defaultStartTimeLabel: "4:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-8",  name: "P. Vasquez",  initials: "PV", homePlantId: "plt-3", homePlantName: "South Gate",  defaultStartTime: "07:00", defaultStartTimeLabel: "7:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-9",  name: "J. Lewis",    initials: "JL", homePlantId: "plt-1", homePlantName: "North Yard",  defaultStartTime: "06:00", defaultStartTimeLabel: "6:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-10", name: "W. Brooks",   initials: "WB", homePlantId: "plt-2", homePlantName: "River Batch", defaultStartTime: "05:00", defaultStartTimeLabel: "5:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-11", name: "L. Martinez", initials: "LM", homePlantId: "plt-2", homePlantName: "River Batch", defaultStartTime: "07:00", defaultStartTimeLabel: "7:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
  { id: "drv-12", name: "N. Foster",   initials: "NF", homePlantId: "plt-1", homePlantName: "North Yard",  defaultStartTime: "04:00", defaultStartTimeLabel: "4:00 AM", hoursRemaining: 11, hoursLimit: 11, hosWarning: false },
];

export const SCHEDULE_WEEK_DATES = [
  "2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13",
  "2026-03-14", "2026-03-15", "2026-03-16",
];

const MOCK_PLANT_IDS: Record<MockPlantName, string> = {
  "North Yard": "plt-1",
  "River Batch": "plt-2",
  "South Gate": "plt-3",
};

interface DaySlot {
  startTime: string;
  startTimeLabel: string;
  deadheadPlantId: string;
  deadheadPlantName: string;
  assignedPlantId: string;
  assignedPlantName: string;
}

function to24(t: MockStartTime): string {
  const match = t.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
  if (!match) return t;
  let h = parseInt(match[1], 10);
  if (match[3] === "PM" && h !== 12) h += 12;
  if (match[3] === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${match[2]}`;
}

function slot(
  startTime: MockStartTime,
  plant: MockPlantName,
  deadhead?: MockPlantName,
): DaySlot {
  const dh = deadhead ?? plant;
  return {
    startTime: to24(startTime),
    startTimeLabel: startTime,
    deadheadPlantId: MOCK_PLANT_IDS[dh],
    deadheadPlantName: dh,
    assignedPlantId: MOCK_PLANT_IDS[plant],
    assignedPlantName: plant,
  };
}

function makeAssignments(
  profile: DriverProfileViewModel,
  week: (DaySlot | "off" | null)[],
): DriverAssignmentViewModel[] {
  return SCHEDULE_WEEK_DATES.map((date, i) => {
    const s = week[i];
    const isOff = s === "off" || s === null;
    return {
      id: `asgn-${profile.id}-${date}`,
      driverId: profile.id,
      driverName: profile.name,
      driverInitials: profile.initials,
      date,
      startTime: isOff ? profile.defaultStartTime : s.startTime,
      startTimeLabel: isOff ? profile.defaultStartTimeLabel : s.startTimeLabel,
      deadheadPlantId: isOff ? profile.homePlantId : s.deadheadPlantId,
      deadheadPlantName: isOff ? profile.homePlantName : s.deadheadPlantName,
      assignedPlantId: isOff ? profile.homePlantId : s.assignedPlantId,
      assignedPlantName: isOff ? profile.homePlantName : s.assignedPlantName,
      isOff,
      offReason: isOff ? "rest_day" : null,
      offReasonLabel: isOff ? "Rest Day" : null,
      isModified: !isOff && s ? (s.deadheadPlantId !== profile.homePlantId || s.assignedPlantId !== profile.homePlantId) : false,
    };
  });
}

const p = mockDriverProfiles;
const n = (t: MockStartTime): DaySlot => slot(t, "North Yard");
const r = (t: MockStartTime): DaySlot => slot(t, "River Batch");
const s = (t: MockStartTime): DaySlot => slot(t, "South Gate");

export const mockDriverAssignments: DriverAssignmentViewModel[] = [
  ...makeAssignments(p[0],  [n("5:00 AM"), n("5:00 AM"), n("5:00 AM"), n("5:00 AM"), n("5:00 AM"), n("5:00 AM"), "off"]),
  ...makeAssignments(p[1],  [n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), "off", "off"]),
  ...makeAssignments(p[2],  [s("5:00 AM"), s("5:00 AM"), s("5:00 AM"), s("5:00 AM"), "off", s("5:00 AM"), "off"]),
  ...makeAssignments(p[3],  [r("5:00 AM"), "off", r("5:00 AM"), r("5:00 AM"), slot("5:00 AM", "North Yard", "River Batch"), "off", "off"]),
  ...makeAssignments(p[4],  [s("5:00 AM"), s("5:00 AM"), s("5:00 AM"), s("5:00 AM"), s("5:00 AM"), "off", "off"]),
  ...makeAssignments(p[5],  [n("6:00 AM"), n("6:00 AM"), "off", n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), "off"]),
  ...makeAssignments(p[6],  [r("4:00 AM"), r("4:00 AM"), r("4:00 AM"), r("4:00 AM"), r("4:00 AM"), "off", "off"]),
  ...makeAssignments(p[7],  [s("7:00 AM"), s("7:00 AM"), s("7:00 AM"), s("7:00 AM"), s("7:00 AM"), "off", "off"]),
  ...makeAssignments(p[8],  [n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), n("6:00 AM"), "off", "off"]),
  ...makeAssignments(p[9],  [r("5:00 AM"), r("5:00 AM"), r("5:00 AM"), r("5:00 AM"), r("5:00 AM"), r("5:00 AM"), "off"]),
  ...makeAssignments(p[10], [r("7:00 AM"), r("7:00 AM"), "off", r("7:00 AM"), slot("7:00 AM", "South Gate", "River Batch"), "off", "off"]),
  ...makeAssignments(p[11], [n("4:00 AM"), n("4:00 AM"), n("4:00 AM"), n("4:00 AM"), n("4:00 AM"), "off", "off"]),
];

/** Plant demand per day — keyed by ISO date string. */
export const mockPlantDemand: Record<string, { plantId: string; plantName: string; driversNeeded: number }[]> = {
  "2026-03-10": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 7 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 4 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 5 }],
  "2026-03-11": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 7 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 4 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 5 }],
  "2026-03-12": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 6 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 3 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 5 }],
  "2026-03-13": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 8 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 4 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 5 }],
  "2026-03-14": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 8 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 4 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 6 }],
  "2026-03-15": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 4 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 2 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 3 }],
  "2026-03-16": [{ plantId: "plt-1", plantName: "North Yard", driversNeeded: 0 }, { plantId: "plt-2", plantName: "River Batch", driversNeeded: 0 }, { plantId: "plt-3", plantName: "South Gate", driversNeeded: 0 }],
};

export function computePlantCoverage(
  assignments: DriverAssignmentViewModel[],
  date: string,
): PlantCoverageViewModel[] {
  const demand = mockPlantDemand[date] ?? [];
  return demand.map(({ plantId, plantName, driversNeeded }) => {
    const driversAssigned = assignments.filter(
      (a) => a.date === date && !a.isOff && a.assignedPlantId === plantId,
    ).length;
    const gap = driversAssigned - driversNeeded;
    const tone: UiTone = gap >= 0 ? "success" : gap >= -1 ? "warning" : "danger";
    return { plantId, plantName, driversNeeded, driversAssigned, gap, tone };
  });
}

export function computeScheduleDaySummary(
  assignments: DriverAssignmentViewModel[],
  date: string,
  dateLabel: string,
  dayLabel: string,
): ScheduleDaySummaryViewModel {
  const dayAssignments = assignments.filter((a) => a.date === date);
  const off = dayAssignments.filter((a) => a.isOff).length;
  const assigned = dayAssignments.filter((a) => !a.isOff).length;
  const unassigned = mockDriverProfiles.length - dayAssignments.length;
  const coverage = computePlantCoverage(assignments, date);
  const coverageGaps = coverage.filter((c) => c.gap < 0).length;
  return { date, dateLabel, dayLabel, totalDrivers: mockDriverProfiles.length, assigned, off, unassigned, coverageGaps };
}

/* ------------------------------------------------------------------ */
/*  Tenant settings mock                                               */
/* ------------------------------------------------------------------ */

export const mockTenantSettings: TenantSettingsViewModel = {
  // Organization
  id: "t_demo_001",
  slug: "chicago-central",
  name: "Chicago Central Ready-Mix",
  legalName: "Chicago Central Ready-Mix LLC",
  logoUrl: null,
  brandColor: "#1e40af",
  companyType: "llc",
  businessLines: ["ready_mix", "aggregates"],
  primaryEmail: "dispatch@chicagocentral.com",
  billingEmail: "billing@chicagocentral.com",
  phone: "+1-312-555-0142",
  website: "https://chicagocentral.com",
  address: {
    street: "4200 W Grand Ave",
    city: "Chicago",
    state: "IL",
    zip: "60651",
    country: "US",
  },
  dotNumber: "1234567",
  mcNumber: "MC-987654",
  nrmcaMemberId: "NRMCA-2024-1138",
  taxId: "36-1234567",
  naicsCode: "327320",

  // Operations
  timezone: "America/Chicago",
  unitSystem: "imperial",
  locale: "en-US",
  currency: "USD",
  fiscalYearStartMonth: 1,
  dispatchMode: "copilot_suggest",
  copilotConfidenceThreshold: 0.75,
  operationalDefaults: {
    defaultDrumTimeLimitMin: 90,
    shortLoadThresholdYd: 3,
    overtimeStartHour: 10,
    saturdayRateMultiplier: 1.5,
    defaultPourWindowMin: 15,
    minLoadSizeYd: 1,
    maxLoadsPerTruck: 12,
    washoutTimeSec: 300,
  },
  serviceRadiusMiles: 45,
  operatesOwnFleet: true,
  hasCentralDispatch: true,

  // Billing
  planTier: "professional",
  planSeats: 25,
  planPlantLimit: 10,
  planTruckLimit: 50,
  billingCurrency: "USD",
  billingProvider: "stripe",
  stripeCustomerId: "cus_demo_xxxx",
  plantCount: 3,
  fleetSize: 18,
  driverCount: 22,

  // Security
  ssoEnabled: false,
  ssoProvider: null,
  ssoConnectionId: null,
  ssoDomain: null,
  mfaRequired: false,
  dataRetentionDays: 2555,
  dataResidencyRegion: "us-east-1",

  // Features
  features: {
    qcModule: true,
    gpsTracking: true,
    creditCheck: true,
    driverHos: true,
    asphaltModule: false,
    pumpScheduling: false,
    customerPortal: false,
    advancedAnalytics: false,
  },

  // Status
  status: "active",
};
