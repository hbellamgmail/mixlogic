import type { CopilotSuggestion, Customer, Mix, Plant, Ticket, Truck } from "@dcop/types";

export interface RulesEvaluationInput {
  tenantId: string;
  now?: Date;
  trucks: Truck[];
  tickets: Ticket[];
  plants: Plant[];
  customers?: Customer[];
  mixes?: Mix[];
}

export type CopilotRule = (input: RulesEvaluationInput) => CopilotSuggestion[];
export interface RulesEngine {
  evaluate(input: RulesEvaluationInput): CopilotSuggestion[];
}

export function createRulesEngine(rules: CopilotRule[] = []): RulesEngine {
  return {
    evaluate(input: RulesEvaluationInput) {
      return rules.flatMap((rule) => rule(input));
    },
  };
}
