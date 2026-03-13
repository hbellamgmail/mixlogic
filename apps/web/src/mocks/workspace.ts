export type ScenarioId = "healthy" | "atRisk" | "copilotHeavy";
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";
export type CopilotDecision = "approve" | "dismiss" | "edit";

export interface MetricCard {
  label: string;
  value: string;
  helper: string;
  tone: Tone;
}

export interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  time: string;
}

export interface QuickLink {
  id: string;
  label: string;
  description: string;
  href: string;
}

export interface LoadItem {
  id: string;
  code: string;
  scheduledAt: string;
  promisedAt: string;
  truckName: string;
  status: "scheduled" | "loading" | "en-route" | "watch";
  quantityYd: number;
}

export interface JobListItem {
  id: string;
  code: string;
  customer: string;
  site: string;
  mixName: string;
  window: string;
  priority: Tone;
  stage: string;
  plantName: string;
  dispatcherNote: string;
  aiSummary: string;
  loads: LoadItem[];
}

export interface PlantSummary {
  id: string;
  name: string;
  status: Tone;
  throughput: string;
  queue: string;
  note: string;
}

export interface FleetSummary {
  id: string;
  truckName: string;
  driverName: string;
  status: Tone;
  location: string;
  nextStop: string;
  assignedJob: string;
}

export interface CopilotInboxItem {
  id: string;
  title: string;
  category: string;
  priority: Tone;
  jobCode: string;
  reason: string;
  impact: string;
  recommendedAction: string;
  confidence: string;
}

export interface OverviewSnapshot {
  title: string;
  subtitle: string;
  metrics: MetricCard[];
  atRiskJobs: JobListItem[];
  recommendations: CopilotInboxItem[];
  activity: ActivityItem[];
  quickLinks: QuickLink[];
}

export interface DispatchBoardView {
  metrics: MetricCard[];
  jobs: JobListItem[];
  inlineRecommendations: CopilotInboxItem[];
  plants: PlantSummary[];
  fleet: FleetSummary[];
}

export interface WorkspaceScenario {
  id: ScenarioId;
  label: string;
  tenantName: string;
  workspaceName: string;
  dateLabel: string;
  overview: OverviewSnapshot;
  dispatch: DispatchBoardView;
  copilotInbox: CopilotInboxItem[];
  jobs: JobListItem[];
  plants: PlantSummary[];
  fleet: FleetSummary[];
  activity: ActivityItem[];
}

export const scenarioOptions: Array<{ id: ScenarioId; label: string }> = [
  { id: "healthy", label: "Calm day" },
  { id: "atRisk", label: "At-risk day" },
  { id: "copilotHeavy", label: "Copilot-heavy" },
];

const commonQuickLinks: QuickLink[] = [
  {
    id: "dispatch",
    label: "Open dispatch board",
    description: "Review active jobs, load timing, and inline AI flags.",
    href: "/dispatch",
  },
  {
    id: "jobs",
    label: "Review jobs",
    description: "Inspect customer commitments, mixes, and load plans.",
    href: "/jobs",
  },
  {
    id: "copilot",
    label: "Open copilot inbox",
    description: "Approve or edit high-impact recommendations.",
    href: "/copilot",
  },
];

const atRiskJobs: JobListItem[] = [
  {
    id: "job-2041",
    code: "J-2041",
    customer: "Summit Structural",
    site: "Meadow Tower Core",
    mixName: "5K pump, 1% accelerator",
    window: "10:00 AM to 11:20 AM",
    priority: "danger",
    stage: "At risk",
    plantName: "North Yard",
    dispatcherNote: "Customer is holding crane crew. A second slip risks a crew reset.",
    aiSummary: "Reassign the follow-up load before North Yard queue drift compounds.",
    loads: [
      {
        id: "ld-4829",
        code: "LD-4829",
        scheduledAt: "9:42 AM",
        promisedAt: "10:05 AM",
        truckName: "Truck 214",
        status: "en-route",
        quantityYd: 10,
      },
      {
        id: "ld-4831",
        code: "LD-4831",
        scheduledAt: "10:06 AM",
        promisedAt: "10:32 AM",
        truckName: "Truck 118",
        status: "loading",
        quantityYd: 10,
      },
      {
        id: "ld-4834",
        code: "LD-4834",
        scheduledAt: "10:28 AM",
        promisedAt: "10:58 AM",
        truckName: "Unassigned",
        status: "watch",
        quantityYd: 10,
      },
    ],
  },
  {
    id: "job-2058",
    code: "J-2058",
    customer: "River Bend Builders",
    site: "West Loop Footings",
    mixName: "6K footing, low-temp set",
    window: "10:40 AM to 11:10 AM",
    priority: "warning",
    stage: "Watch closely",
    plantName: "South Gate",
    dispatcherNote: "Mix path needs explicit approval if the plant queue climbs over 10 minutes.",
    aiSummary: "Keep the mix at South Gate until the first truck clears, then confirm plant fit.",
    loads: [
      {
        id: "ld-4840",
        code: "LD-4840",
        scheduledAt: "10:18 AM",
        promisedAt: "10:44 AM",
        truckName: "Truck 129",
        status: "scheduled",
        quantityYd: 8,
      },
      {
        id: "ld-4844",
        code: "LD-4844",
        scheduledAt: "10:42 AM",
        promisedAt: "11:02 AM",
        truckName: "Truck 501",
        status: "watch",
        quantityYd: 8,
      },
    ],
  },
];

const healthyJobs: JobListItem[] = [
  {
    id: "job-2002",
    code: "J-2002",
    customer: "Lakeside Concrete",
    site: "Lakeside Garage Ramp",
    mixName: "4K wall, standard set",
    window: "12:00 PM to 1:10 PM",
    priority: "success",
    stage: "On track",
    plantName: "River Batch",
    dispatcherNote: "Auto-managed. No site variance reported.",
    aiSummary: "Spacing is holding inside plan. No action required.",
    loads: [
      {
        id: "ld-4850",
        code: "LD-4850",
        scheduledAt: "11:40 AM",
        promisedAt: "12:08 PM",
        truckName: "Truck 275",
        status: "scheduled",
        quantityYd: 8,
      },
      {
        id: "ld-4854",
        code: "LD-4854",
        scheduledAt: "12:02 PM",
        promisedAt: "12:28 PM",
        truckName: "Truck 312",
        status: "scheduled",
        quantityYd: 8,
      },
    ],
  },
  {
    id: "job-2015",
    code: "J-2015",
    customer: "Metro School Works",
    site: "Benton Elementary",
    mixName: "3.5K exterior flatwork",
    window: "1:10 PM to 1:50 PM",
    priority: "info",
    stage: "Scheduled",
    plantName: "South Gate",
    dispatcherNote: "Short haul. Standard staffing will cover.",
    aiSummary: "Healthy route and plant balance. No intervention required.",
    loads: [
      {
        id: "ld-4861",
        code: "LD-4861",
        scheduledAt: "12:52 PM",
        promisedAt: "1:16 PM",
        truckName: "Truck 188",
        status: "scheduled",
        quantityYd: 7,
      },
    ],
  },
  {
    id: "job-1964",
    code: "J-1964",
    customer: "Harbor Utilities",
    site: "Harbor Service Pads",
    mixName: "5K utility pad mix",
    window: "2:00 PM to 2:50 PM",
    priority: "success",
    stage: "On track",
    plantName: "River Batch",
    dispatcherNote: "No customer variance. Copilot is maintaining the cadence.",
    aiSummary: "Low risk. Plant and fleet conditions support the plan.",
    loads: [
      {
        id: "ld-4870",
        code: "LD-4870",
        scheduledAt: "1:40 PM",
        promisedAt: "2:04 PM",
        truckName: "Truck 611",
        status: "scheduled",
        quantityYd: 9,
      },
    ],
  },
];

const basePlants: PlantSummary[] = [
  {
    id: "plant-1",
    name: "North Yard",
    status: "warning",
    throughput: "92 yd/hr",
    queue: "6 trucks",
    note: "One batch lane is offline. Avoid sending low-priority work here.",
  },
  {
    id: "plant-2",
    name: "River Batch",
    status: "success",
    throughput: "126 yd/hr",
    queue: "3 trucks",
    note: "Best overflow option for standard-set jobs.",
  },
  {
    id: "plant-3",
    name: "South Gate",
    status: "info",
    throughput: "104 yd/hr",
    queue: "2 trucks",
    note: "Stable for specialty work as long as queue time stays contained.",
  },
];

const baseFleet: FleetSummary[] = [
  {
    id: "truck-214",
    truckName: "Truck 214",
    driverName: "M. Ortega",
    status: "info",
    location: "I-90 east of Austin",
    nextStop: "ETA 10:03 AM Meadow Tower",
    assignedJob: "J-2041",
  },
  {
    id: "truck-118",
    truckName: "Truck 118",
    driverName: "K. Patino",
    status: "warning",
    location: "North Yard chute 2",
    nextStop: "Batch release 10:11 AM",
    assignedJob: "J-2041",
  },
  {
    id: "truck-307",
    truckName: "Truck 307",
    driverName: "R. Mills",
    status: "success",
    location: "River Batch ready line",
    nextStop: "Awaiting dispatch release",
    assignedJob: "J-1987",
  },
  {
    id: "truck-501",
    truckName: "Truck 501",
    driverName: "D. Hsu",
    status: "warning",
    location: "South Gate staging lane",
    nextStop: "Hold for mix confirmation",
    assignedJob: "J-2058",
  },
];

const atRiskInbox: CopilotInboxItem[] = [
  {
    id: "cop-1",
    title: "Reassign Truck 214 after unload",
    category: "Truck reassignment",
    priority: "danger",
    jobCode: "J-2041",
    reason: "North Yard queue drift will likely push Load 03 beyond the crane window.",
    impact: "Prevents a crew reset and keeps Meadow Tower inside its commitment.",
    recommendedAction: "Approve the truck swap and alert the site to a 6 minute spacing change.",
    confidence: "91%",
  },
  {
    id: "cop-2",
    title: "Keep Parkline at River Batch for now",
    category: "Plant routing",
    priority: "warning",
    jobCode: "J-1987",
    reason: "Traffic variance is rising, but current plant throughput can still absorb the load.",
    impact: "Avoids unnecessary yard churn while keeping the deck pour on plan.",
    recommendedAction: "Hold the current plan for 12 more minutes before considering a reroute.",
    confidence: "77%",
  },
  {
    id: "cop-3",
    title: "Require approval before releasing Load 02",
    category: "Mix-sensitive",
    priority: "warning",
    jobCode: "J-2058",
    reason: "The footing mix stays viable only if South Gate queue time remains controlled.",
    impact: "Protects the spec while limiting schedule slip to a manageable window.",
    recommendedAction: "Approve or hold the second load after the first truck clears the plant queue.",
    confidence: "84%",
  },
];

const healthyInbox: CopilotInboxItem[] = [
  {
    id: "cop-healthy-1",
    title: "Bundle Benton status updates automatically",
    category: "Customer communication",
    priority: "info",
    jobCode: "J-2015",
    reason: "The route is stable and the customer expects a routine status note.",
    impact: "Saves dispatch touch time without affecting load flow.",
    recommendedAction: "Approve automated progress updates for the next two loads.",
    confidence: "82%",
  },
];

const heavyInbox: CopilotInboxItem[] = [
  ...atRiskInbox,
  {
    id: "cop-heavy-1",
    title: "Advance River Batch commercial loads by 8 minutes",
    category: "Queue shaping",
    priority: "warning",
    jobCode: "J-2002",
    reason: "Rebalancing now preserves Meadow Tower capacity without creating a new bottleneck.",
    impact: "Improves plant utilization and reduces downstream dispatch churn.",
    recommendedAction: "Approve the reshuffle and send an updated yard release plan.",
    confidence: "74%",
  },
  {
    id: "cop-heavy-2",
    title: "Escalate site readiness at Harbor Service Pads",
    category: "Site coordination",
    priority: "info",
    jobCode: "J-1964",
    reason: "Delivery is healthy, but the customer has not confirmed receiving crew readiness.",
    impact: "Avoids truck dwell time and missed unload windows later in the shift.",
    recommendedAction: "Send a site readiness nudge through the customer contact workflow.",
    confidence: "69%",
  },
];

const activityFeed: ActivityItem[] = [
  {
    id: "act-1",
    title: "North Yard queue increased",
    detail: "Batch queue crossed 18 minutes after lane maintenance began.",
    time: "9:26 AM",
  },
  {
    id: "act-2",
    title: "Truck 118 completed washout",
    detail: "Vehicle is back in the yard but behind the ideal release cadence.",
    time: "9:41 AM",
  },
  {
    id: "act-3",
    title: "Traffic variance updated",
    detail: "Inbound corridor to West Loop widened by 7 minutes.",
    time: "9:48 AM",
  },
];

function buildOverview(
  title: string,
  subtitle: string,
  metrics: MetricCard[],
  atRisk: JobListItem[],
  recommendations: CopilotInboxItem[],
): OverviewSnapshot {
  return {
    title,
    subtitle,
    metrics,
    atRiskJobs: atRisk,
    recommendations,
    activity: activityFeed,
    quickLinks: commonQuickLinks,
  };
}

export function getWorkspaceScenario(id: ScenarioId): WorkspaceScenario {
  if (id === "healthy") {
    const jobs = [...healthyJobs, atRiskJobs[1]];
    return {
      id,
      label: "Calm day",
      tenantName: "Chicago Central",
      workspaceName: "Dcop demo tenant",
      dateLabel: "Thursday, March 12",
      overview: buildOverview(
        "A calm operating day with one job worth watching.",
        "The product should read like premium SaaS software first: summary-driven, clear, and AI-assisted rather than AI-dominated.",
        [
          { label: "Jobs today", value: "12", helper: "Most jobs are on plan across three plants.", tone: "success" },
          { label: "Active loads", value: "24", helper: "Load release cadence is stable this hour.", tone: "info" },
          { label: "Pending approvals", value: "1", helper: "Only one low-risk recommendation is awaiting review.", tone: "warning" },
          { label: "Plants under watch", value: "1", helper: "North Yard needs monitoring but not escalation.", tone: "warning" },
        ],
        [atRiskJobs[1]],
        healthyInbox,
      ),
      dispatch: {
        metrics: [
          { label: "Active jobs", value: "8", helper: "Three jobs are in live movement windows.", tone: "info" },
          { label: "At-risk jobs", value: "1", helper: "Only the footing mix needs explicit review.", tone: "warning" },
          { label: "Available trucks", value: "11", helper: "Fleet availability is ahead of plan.", tone: "success" },
          { label: "Pending AI actions", value: "1", helper: "Low-touch recommendations only.", tone: "info" },
        ],
        jobs,
        inlineRecommendations: healthyInbox,
        plants: basePlants,
        fleet: baseFleet,
      },
      copilotInbox: healthyInbox,
      jobs,
      plants: basePlants,
      fleet: baseFleet,
      activity: activityFeed,
    };
  }

  if (id === "copilotHeavy") {
    const jobs = [...atRiskJobs, ...healthyJobs];
    return {
      id,
      label: "Copilot-heavy",
      tenantName: "Chicago Central",
      workspaceName: "Dcop demo tenant",
      dateLabel: "Thursday, March 12",
      overview: buildOverview(
        "AI is surfacing more work than usual, but the operator still stays in control.",
        "This scenario stresses the inbox and inline recommendation patterns without turning the whole product into an assistant chat surface.",
        [
          { label: "Jobs today", value: "15", helper: "The day is full but still manageable with good triage.", tone: "info" },
          { label: "Active loads", value: "31", helper: "High volume means recommendation quality matters more.", tone: "warning" },
          { label: "Pending approvals", value: "5", helper: "Copilot is surfacing several worthwhile optimizations.", tone: "danger" },
          { label: "Plants under watch", value: "2", helper: "Routing decisions are actively being optimized.", tone: "warning" },
        ],
        atRiskJobs,
        heavyInbox.slice(0, 3),
      ),
      dispatch: {
        metrics: [
          { label: "Active jobs", value: "11", helper: "More jobs are inside live windows than normal.", tone: "warning" },
          { label: "At-risk jobs", value: "2", helper: "Several loads could slip without approval.", tone: "danger" },
          { label: "Available trucks", value: "7", helper: "Fleet slack is getting tighter.", tone: "warning" },
          { label: "Pending AI actions", value: "5", helper: "The copilot needs human review on multiple fronts.", tone: "danger" },
        ],
        jobs,
        inlineRecommendations: heavyInbox,
        plants: basePlants,
        fleet: baseFleet,
      },
      copilotInbox: heavyInbox,
      jobs,
      plants: basePlants,
      fleet: baseFleet,
      activity: activityFeed,
    };
  }

  const jobs = [...atRiskJobs, ...healthyJobs];
  return {
    id: "atRisk",
    label: "At-risk day",
    tenantName: "Chicago Central",
    workspaceName: "Dcop demo tenant",
    dateLabel: "Thursday, March 12",
    overview: buildOverview(
      "A premium SaaS overview for the day-of operation.",
      "Lead with decisions, not wallboard noise. Show what needs attention, what AI suggests, and where the operation is still healthy.",
      [
        { label: "Jobs today", value: "14", helper: "Customer commitments are spread across three plants.", tone: "info" },
        { label: "Active loads", value: "28", helper: "Several loads are already in-flight this hour.", tone: "info" },
        { label: "Pending approvals", value: "3", helper: "These recommendations could prevent the highest-risk slips.", tone: "danger" },
        { label: "Plants under watch", value: "2", helper: "North Yard and South Gate both need active attention.", tone: "warning" },
      ],
      atRiskJobs,
      atRiskInbox,
    ),
    dispatch: {
      metrics: [
        { label: "Active jobs", value: "9", helper: "Four jobs are moving right now.", tone: "info" },
        { label: "At-risk jobs", value: "2", helper: "Both need a dispatcher decision inside 20 minutes.", tone: "danger" },
        { label: "Available trucks", value: "8", helper: "Enough capacity exists if dispatch rebalances quickly.", tone: "warning" },
        { label: "Pending AI actions", value: "3", helper: "All recommendations are tied to real timing risk.", tone: "danger" },
      ],
      jobs,
      inlineRecommendations: atRiskInbox,
      plants: basePlants,
      fleet: baseFleet,
    },
    copilotInbox: atRiskInbox,
    jobs,
    plants: basePlants,
    fleet: baseFleet,
    activity: activityFeed,
  };
}
