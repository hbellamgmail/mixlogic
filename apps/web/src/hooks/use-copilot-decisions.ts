import { useState } from "react";

import type { CopilotDecision, SuggestionViewModel } from "@dcop/types";

interface DecisionRecord {
  itemId: string;
  action: CopilotDecision;
  timestamp: string;
}

export function useCopilotDecisions(suggestions: SuggestionViewModel[]) {
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);

  const pendingInbox = suggestions.filter(
    (item) => !decisions.some((d) => d.itemId === item.id),
  );

  const resolvedInbox = decisions
    .map((decision) => {
      const item = suggestions.find((s) => s.id === decision.itemId);
      if (!item) return null;
      return { ...decision, item };
    })
    .filter(
      (entry): entry is DecisionRecord & { item: SuggestionViewModel } =>
        Boolean(entry),
    );

  function handleDecision(itemId: string, action: CopilotDecision) {
    setDecisions((current) => {
      if (current.some((d) => d.itemId === itemId)) return current;
      return [{ itemId, action, timestamp: "Just now" }, ...current];
    });
  }

  return { pendingInbox, resolvedInbox, handleDecision };
}
