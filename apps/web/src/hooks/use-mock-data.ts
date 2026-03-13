import {
  MOCK_DATE_LABEL,
  MOCK_TENANT,
  mockActivity,
  mockDispatchMetrics,
  mockFleet,
  mockJobs,
  mockOverviewMetrics,
  mockPlants,
  mockQuickLinks,
  mockSuggestions,
} from "@/mocks/data";

export function useMockData() {
  return {
    tenant: MOCK_TENANT,
    dateLabel: MOCK_DATE_LABEL,
    jobs: mockJobs,
    plants: mockPlants,
    fleet: mockFleet,
    suggestions: mockSuggestions,
    activity: mockActivity,
    overviewMetrics: mockOverviewMetrics,
    dispatchMetrics: mockDispatchMetrics,
    quickLinks: mockQuickLinks,
  };
}
