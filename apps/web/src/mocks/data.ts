import type {
  ActivityItemViewModel,
  JobViewModel,
  MetricCardViewModel,
  PlantViewModel,
  QuickLinkViewModel,
  SuggestionViewModel,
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
