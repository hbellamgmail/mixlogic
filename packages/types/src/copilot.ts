export type SuggestionType =
  | "truck_idle_alert"
  | "drum_time_warning"
  | "plant_material_low"
  | "eta_slipping"
  | "schedule_optimization"
  | "ticket_reassignment"
  | "mix_mismatch"
  | "quote_not_dispatched"
  | "customer_credit_warning";

export interface CopilotSuggestion {
  id: string;
  tenantId: string;
  timestamp: Date;
  type: SuggestionType;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  reasoning: string;
  confidence: number;
  suggestedAction: Record<string, unknown> | null;
  relatedEntities: {
    truckIds?: string[];
    ticketIds?: string[];
    orderIds?: string[];
    plantIds?: string[];
    customerIds?: string[];
  };
  dispatcherResponse: "pending" | "accepted" | "modified" | "ignored" | null;
  dispatcherModification: string | null;
  respondedAt: Date | null;
}
