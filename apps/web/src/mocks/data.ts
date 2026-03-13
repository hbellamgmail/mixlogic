import type {
  ActivityItemViewModel,
  AttentionItemViewModel,
  CopilotStatusViewModel,
  DispatchJobViewModel,
  EnrichedMetricViewModel,
  FleetPulseSegment,
  FleetSidebarSummaryViewModel,
  FleetSidebarTruckViewModel,
  FleetSummaryViewModel,
  JobViewModel,
  MetricCardViewModel,
  PlantCapacityViewModel,
  PlantMiniViewModel,
  PlantViewModel,
  QuickLinkViewModel,
  ShiftContextViewModel,
  SuggestionViewModel,
  TimelineTicketViewModel,
  TruckViewModel,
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
        mixDescription: "5K pump, 1% accelerator",
        windowLabel: "10:00–11:20 AM",
        totalYd: 30,
        deliveredYd: 0,
        plantName: "North Yard",
        plantId: "plant-1",
        tone: "danger",
        tickets: [
          { id: "tk-4829", code: "#4829", stage: "in_transit", tone: "info", truckName: "T-214", truckId: "truck-214", quantityYd: 10, metricLabel: "ETA 10:03" },
          { id: "tk-4831", code: "#4831", stage: "loading", tone: "warning", truckName: "T-118", truckId: "truck-118", quantityYd: 10, metricLabel: "Drum 0m" },
          { id: "tk-4834", code: "#4834", stage: "queued", tone: "danger", truckName: null, truckId: null, quantityYd: 10, metricLabel: "Needs truck" },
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
        mixDescription: "6K footing, low-temp set",
        windowLabel: "10:40–11:10 AM",
        totalYd: 16,
        deliveredYd: 0,
        plantName: "South Gate",
        plantId: "plant-3",
        tone: "warning",
        tickets: [
          { id: "tk-4840", code: "#4840", stage: "at_plant", tone: "neutral", truckName: "T-129", truckId: "truck-129", quantityYd: 8, metricLabel: "Queue pos 3" },
          { id: "tk-4844", code: "#4844", stage: "queued", tone: "warning", truckName: "T-501", truckId: "truck-501", quantityYd: 8, metricLabel: "Held" },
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
        mixDescription: "4K deck, standard set",
        windowLabel: "9:30–11:00 AM",
        totalYd: 24,
        deliveredYd: 8,
        plantName: "River Batch",
        plantId: "plant-2",
        tone: "info",
        tickets: [
          { id: "tk-4810", code: "#4810", stage: "pouring", tone: "success", truckName: "T-307", truckId: "truck-307", quantityYd: 8, metricLabel: "On site 12m" },
          { id: "tk-4815", code: "#4815", stage: "in_transit", tone: "info", truckName: "T-275", truckId: "truck-275", quantityYd: 8, metricLabel: "ETA 10:18" },
          { id: "tk-4820", code: "#4820", stage: "queued", tone: "neutral", truckName: "T-312", truckId: "truck-312", quantityYd: 8, metricLabel: "11:00 AM" },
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
        mixDescription: "4K wall, standard set",
        windowLabel: "12:00–1:10 PM",
        totalYd: 16,
        deliveredYd: 0,
        plantName: "River Batch",
        plantId: "plant-2",
        tone: "success",
        tickets: [
          { id: "tk-4850", code: "#4850", stage: "queued", tone: "neutral", truckName: "T-275", truckId: "truck-275", quantityYd: 8, metricLabel: "11:40 AM" },
          { id: "tk-4854", code: "#4854", stage: "queued", tone: "neutral", truckName: "T-312", truckId: "truck-312", quantityYd: 8, metricLabel: "12:02 PM" },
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
        mixDescription: "3.5K exterior flatwork",
        windowLabel: "1:10–1:50 PM",
        totalYd: 7,
        deliveredYd: 0,
        plantName: "South Gate",
        plantId: "plant-3",
        tone: "info",
        tickets: [
          { id: "tk-4861", code: "#4861", stage: "queued", tone: "neutral", truckName: "T-188", truckId: "truck-188", quantityYd: 7, metricLabel: "12:52 PM" },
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
        mixDescription: "5K utility pad mix",
        windowLabel: "2:00–2:50 PM",
        totalYd: 18,
        deliveredYd: 0,
        plantName: "River Batch",
        plantId: "plant-2",
        tone: "success",
        tickets: [
          { id: "tk-4870", code: "#4870", stage: "queued", tone: "neutral", truckName: "T-611", truckId: "truck-611", quantityYd: 9, metricLabel: "1:40 PM" },
          { id: "tk-4875", code: "#4875", stage: "queued", tone: "neutral", truckName: null, truckId: null, quantityYd: 9, metricLabel: "Needs truck" },
        ],
      },
    ],
    suggestions: [],
  },
];

export const mockFleetSidebar: FleetSidebarTruckViewModel[] = [
  // Available / Idle
  { id: "truck-440", name: "T-440", driverInitial: "J.L.", stage: "idle", tone: "warning", assignedJobCode: null, metricLabel: "Idle 22m" },
  { id: "truck-612", name: "T-612", driverInitial: "S.K.", stage: "idle", tone: "warning", assignedJobCode: null, metricLabel: "Idle 8m" },
  // En route
  { id: "truck-214", name: "T-214", driverInitial: "M.O.", stage: "in_transit", tone: "info", assignedJobCode: "J-2041", metricLabel: "ETA 10:03", dotWarning: true },
  { id: "truck-275", name: "T-275", driverInitial: "A.R.", stage: "in_transit", tone: "info", assignedJobCode: "J-1987", metricLabel: "ETA 10:18" },
  // Loading
  { id: "truck-118", name: "T-118", driverInitial: "K.P.", stage: "loading", tone: "success", assignedJobCode: "J-2041", metricLabel: "Drum 0m" },
  // At plant
  { id: "truck-129", name: "T-129", driverInitial: "P.V.", stage: "at_plant", tone: "neutral", assignedJobCode: "J-2058", metricLabel: "Queue 3" },
  { id: "truck-501", name: "T-501", driverInitial: "D.H.", stage: "at_plant", tone: "neutral", assignedJobCode: "J-2058", metricLabel: "Held" },
  { id: "truck-312", name: "T-312", driverInitial: "L.M.", stage: "at_plant", tone: "neutral", assignedJobCode: "J-1987", metricLabel: "Queued" },
  // At site
  { id: "truck-307", name: "T-307", driverInitial: "R.M.", stage: "at_site", tone: "success", assignedJobCode: "J-1987", metricLabel: "On site 12m", dotWarning: true },
  // Returning
  { id: "truck-188", name: "T-188", driverInitial: "C.T.", stage: "returning", tone: "neutral", assignedJobCode: "J-2015", metricLabel: "Return 10:40" },
  { id: "truck-611", name: "T-611", driverInitial: "W.B.", stage: "returning", tone: "neutral", assignedJobCode: "J-1964", metricLabel: "Return 10:52" },
  // Down
  { id: "truck-099", name: "T-099", driverInitial: "N.F.", stage: "down", tone: "danger", assignedJobCode: null, metricLabel: "Mech issue" },
];

/* ------------------------------------------------------------------ */
/*  Plant capacity strip                                               */
/* ------------------------------------------------------------------ */

export const mockPlantCapacity: PlantCapacityViewModel[] = [
  {
    plantId: "plant-north",
    plantName: "North Yard",
    slots: [
      { hourLabel: "10 AM", loadCount: 6, capacity: 5, level: "over_committed", tone: "danger" },
      { hourLabel: "11 AM", loadCount: 4, capacity: 5, level: "near_capacity", tone: "warning" },
      { hourLabel: "12 PM", loadCount: 2, capacity: 5, level: "available", tone: "success" },
    ],
  },
  {
    plantId: "plant-river",
    plantName: "River Batch",
    slots: [
      { hourLabel: "10 AM", loadCount: 3, capacity: 6, level: "available", tone: "success" },
      { hourLabel: "11 AM", loadCount: 2, capacity: 6, level: "available", tone: "success" },
      { hourLabel: "12 PM", loadCount: 1, capacity: 6, level: "available", tone: "success" },
    ],
  },
  {
    plantId: "plant-south",
    plantName: "South Gate",
    slots: [
      { hourLabel: "10 AM", loadCount: 4, capacity: 4, level: "near_capacity", tone: "warning" },
      { hourLabel: "11 AM", loadCount: 2, capacity: 4, level: "available", tone: "success" },
      { hourLabel: "12 PM", loadCount: 1, capacity: 4, level: "available", tone: "success" },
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
