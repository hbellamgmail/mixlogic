export interface CopilotStreamEventStatus {
  type: "status";
  phase: string;
  message: string;
}

export interface CopilotStreamEventToolCall {
  type: "tool_call";
  toolName: string;
  args: Record<string, unknown>;
}

export interface CopilotStreamEventToolResult {
  type: "tool_result";
  toolName: string;
  summary: string;
  durationMs: number;
}

export interface CopilotStreamEventReasoning {
  type: "reasoning";
  delta: string;
}

export interface CopilotStreamEventSuggestion {
  type: "suggestion";
  suggestion: {
    id: string;
    title: string;
    severity: "critical" | "warning" | "info";
    description: string;
    reasoning: string;
    confidence: number;
    action: Record<string, unknown>;
    relatedEntities: {
      truckIds?: string[];
      ticketIds?: string[];
      orderIds?: string[];
      plantIds?: string[];
      customerIds?: string[];
    };
  };
}

export interface CopilotStreamEventComplete {
  type: "complete";
  planningDate: string;
  totalSuggestions: number;
  durationMs: number;
}

export interface CopilotStreamEventError {
  type: "error";
  message: string;
  code?: string;
}

export type CopilotStreamEvent =
  | CopilotStreamEventStatus
  | CopilotStreamEventToolCall
  | CopilotStreamEventToolResult
  | CopilotStreamEventReasoning
  | CopilotStreamEventSuggestion
  | CopilotStreamEventComplete
  | CopilotStreamEventError;
