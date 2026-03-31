import { z } from "zod";

export type AgentCapability =
  | "reassign_driver"
  | "change_driver_start_time"
  | "move_order_to_plant"
  | "flag_capacity_gap";

export type AgentPhase = "mvp" | "phase1" | "phase2" | "future";

export const agentInputSchemas = {
  "scheduler-helper": z.object({
    planningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
} as const;

export type AgentId = keyof typeof agentInputSchemas;

export interface CopilotAgentDef<TId extends AgentId = AgentId> {
  id: TId;
  name: string;
  description: string;
  capabilities: AgentCapability[];
  inputSchema: (typeof agentInputSchemas)[TId];
  phase: AgentPhase;
}

export type CopilotAgentRegistry = {
  [K in AgentId]: CopilotAgentDef<K>;
};

export const COPILOT_AGENTS: CopilotAgentRegistry = {
  "scheduler-helper": {
    id: "scheduler-helper",
    name: "Scheduler Helper",
    description:
      "Analyzes daily schedule data — orders, driver assignments, plant coverage, and truck availability — to generate actionable optimization suggestions for the dispatcher.",
    capabilities: [
      "reassign_driver",
      "change_driver_start_time",
      "move_order_to_plant",
      "flag_capacity_gap",
    ],
    inputSchema: agentInputSchemas["scheduler-helper"],
    phase: "mvp",
  },
};
