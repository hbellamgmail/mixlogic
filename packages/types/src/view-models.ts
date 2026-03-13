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
