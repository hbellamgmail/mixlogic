import {
  mockAttentionItems,
  mockCopilotMetrics,
  mockCopilotStatus,
  mockDecisionLog,
  mockEnrichedMetrics,
  mockFleetPulse,
  mockFleetSummary,
  mockJobs,
  mockPlantDashboards,
  mockPlantOpsCards,
  mockPlants,
  mockPlantsMini,
  mockShiftContext,
  mockSuggestions,
} from "@/mocks/data";

export function useMockData() {
  return {
    jobs: mockJobs,
    plants: mockPlants,
    suggestions: mockSuggestions,
    attentionItems: mockAttentionItems,
    shiftContext: mockShiftContext,
    fleetPulse: mockFleetPulse,
    enrichedMetrics: mockEnrichedMetrics,
    copilotStatus: mockCopilotStatus,
    copilotMetrics: mockCopilotMetrics,
    decisionLog: mockDecisionLog,
    plantsMini: mockPlantsMini,
    fleetSummary: mockFleetSummary,
    plantDashboards: mockPlantDashboards,
    plantOpsCards: mockPlantOpsCards,
  };
}
