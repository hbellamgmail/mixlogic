import type { CopilotSuggestion } from "./copilot";
import type { Plant, Ticket, TruckStatus } from "./entities";

export type UiTone = "neutral" | "info" | "success" | "warning" | "danger";

export type CopilotDecision = "approve" | "dismiss" | "edit";

export interface TruckViewModel {
  id: string;
  name: string;
  driverName: string;
  status: TruckStatus;
  tone: UiTone;
  locationLabel: string;
  etaLabel: string | null;
  assignedJobCode: string;
  drumTimeMin: number;
  speed: number;
}

export interface PlantViewModel {
  id: string;
  name: string;
  status: Plant["status"];
  tone: UiTone;
  throughputLabel: string;
  queueLabel: string;
  note: string;
}

export type LoadStatus = "scheduled" | "loading" | "en-route" | "watch";

export interface LoadViewModel {
  id: string;
  code: string;
  scheduledAt: string;
  promisedAt: string;
  truckName: string;
  status: LoadStatus;
  quantityYd: number;
}

export interface JobViewModel {
  id: string;
  code: string;
  customerName: string;
  siteAddress: string;
  mixDescription: string;
  windowLabel: string;
  priority: UiTone;
  stageLabel: string;
  plantName: string;
  dispatcherNote: string;
  aiSummary: string;
  loads: LoadViewModel[];
}

export interface SuggestionViewModel {
  id: string;
  title: string;
  category: string;
  priorityTone: UiTone;
  jobCode: string;
  reasoning: string;
  impact: string;
  recommendedAction: string;
  confidence: number;
  confidenceLabel: string;
  relatedEntities: CopilotSuggestion["relatedEntities"];
  dispatcherResponse: CopilotSuggestion["dispatcherResponse"];
}

export interface MetricCardViewModel {
  label: string;
  value: string;
  helper: string;
  tone: UiTone;
}

export interface ActivityItemViewModel {
  id: string;
  title: string;
  detail: string;
  time: string;
}

export interface QuickLinkViewModel {
  id: string;
  label: string;
  description: string;
  href: string;
}

export type AttentionSource = "job" | "plant" | "copilot";

export interface AttentionItemViewModel {
  id: string;
  tone: UiTone;
  title: string;
  detail: string;
  source: AttentionSource;
  href: string;
  urgencyLabel?: string;
}

export interface ShiftContextViewModel {
  greeting: string;
  timeRemainingLabel: string;
  loadsRemainingLabel: string;
  dateLabel: string;
  tenantName: string;
}

export type FleetPulseStatus = "en_route" | "loading" | "at_plant" | "idle" | "down";

export interface FleetPulseSegment {
  status: FleetPulseStatus;
  label: string;
  count: number;
  tone: UiTone;
}

export interface EnrichedMetricViewModel {
  label: string;
  value: string;
  delta?: string;
  context?: string;
  tone: UiTone;
}

export interface CopilotStatusViewModel {
  loadsMonitored: number;
  activeAlerts: number;
  lastCheckLabel: string;
}

export interface PlantMiniViewModel {
  id: string;
  name: string;
  tone: UiTone;
  queueCount: number;
  cementPct: number;
}

export interface FleetSummaryViewModel {
  total: number;
  enRoute: number;
  loading: number;
  atPlant: number;
  idle: number;
  down: number;
}

/* ------------------------------------------------------------------ */
/*  Dispatch page view-models                                         */
/* ------------------------------------------------------------------ */

export type TicketStage =
  | "queued"
  | "at_plant"
  | "loading"
  | "in_transit"
  | "at_site"
  | "pouring"
  | "returning"
  | "complete";

export interface DispatchTicketViewModel {
  id: string;
  code: string;
  stage: TicketStage;
  tone: UiTone;
  truckName: string | null;
  truckId: string | null;
  quantityYd: number;
  /** Stage-specific metric shown in the ticket row */
  metricLabel: string;
}

export interface DispatchOrderViewModel {
  id: string;
  code: string;
  mixDescription: string;
  windowLabel: string;
  totalYd: number;
  deliveredYd: number;
  plantName: string;
  plantId: string;
  tone: UiTone;
  tickets: DispatchTicketViewModel[];
}

export type DispatchTimeGroup = "now" | "next_hour" | "later";

export interface DispatchJobViewModel {
  id: string;
  code: string;
  customerName: string;
  siteAddress: string;
  priority: UiTone;
  stageLabel: string;
  urgencyLabel?: string;
  orders: DispatchOrderViewModel[];
  /** Copilot suggestions related to this job */
  suggestions: SuggestionViewModel[];
  timeGroup: DispatchTimeGroup;
}

export interface FleetSidebarTruckViewModel {
  id: string;
  name: string;
  driverInitial: string;
  stage: TicketStage | "idle" | "down";
  tone: UiTone;
  assignedJobCode: string | null;
  /** Key metric: ETA, drum time, idle duration, etc. */
  metricLabel: string;
  /** True when driver is approaching DOT overtime limit */
  dotWarning?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Plant capacity strip                                               */
/* ------------------------------------------------------------------ */

export type CapacityLevel = "available" | "near_capacity" | "over_committed";

export interface PlantCapacitySlotViewModel {
  hourLabel: string;
  loadCount: number;
  capacity: number;
  level: CapacityLevel;
  tone: UiTone;
}

export interface PlantCapacityViewModel {
  plantId: string;
  plantName: string;
  slots: PlantCapacitySlotViewModel[];
}

/* ------------------------------------------------------------------ */
/*  Ticket timeline                                                    */
/* ------------------------------------------------------------------ */

export interface TimelineTicketViewModel {
  ticketId: string;
  ticketCode: string;
  jobCode: string;
  stage: TicketStage;
  tone: UiTone;
  /** Minutes offset from "now" — positions the dot on the time axis (0–180) */
  minutesFromNow: number;
  tooltipLabel: string;
}

/* ------------------------------------------------------------------ */
/*  Fleet sidebar summary                                              */
/* ------------------------------------------------------------------ */

export interface FleetSidebarSummaryViewModel {
  total: number;
  active: number;
  idle: number;
  down: number;
  /** Drivers approaching DOT hours limit */
  dotWarningCount: number;
}
