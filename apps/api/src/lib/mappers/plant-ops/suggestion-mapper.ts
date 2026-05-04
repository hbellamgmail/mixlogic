// Server-side equivalent of apps/web/src/pages/copilot/copilot-page.tsx
// `mapSuggestionToViewModel`. Lives here so the plant ops router can return
// fully-formed SuggestionViewModel objects without the frontend having to
// re-map raw CopilotSuggestion rows.

import type { CopilotSuggestion, SuggestionViewModel, UiTone } from "@dcop/types";

function suggestionTone(severity: CopilotSuggestion["severity"]): UiTone {
  if (severity === "critical") return "danger";
  if (severity === "warning") return "warning";
  return "info";
}

function formatCategory(type: CopilotSuggestion["type"]): string {
  return type.replace(/_/g, " ");
}

function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`;
}

export function mapSuggestionToViewModel(
  suggestion: CopilotSuggestion,
): SuggestionViewModel {
  const actionSummary =
    typeof suggestion.suggestedAction?.summary === "string"
      ? suggestion.suggestedAction.summary
      : suggestion.description;

  return {
    id: suggestion.id,
    title: suggestion.title,
    category: formatCategory(suggestion.type),
    priorityTone: suggestionTone(suggestion.severity),
    projectCode: suggestion.relatedEntities.orderIds?.[0] ?? "",
    reasoning: suggestion.reasoning,
    impact: suggestion.description,
    recommendedAction: actionSummary,
    confidence: suggestion.confidence,
    confidenceLabel: formatConfidence(suggestion.confidence),
    relatedEntities: suggestion.relatedEntities,
    dispatcherResponse: suggestion.dispatcherResponse,
  };
}

/** Filter raw suggestions to only those tagged for the given plantId. */
export function filterSuggestionsForPlant(
  suggestions: CopilotSuggestion[],
  plantId: string,
): CopilotSuggestion[] {
  return suggestions.filter((s) => s.relatedEntities?.plantIds?.includes(plantId));
}
