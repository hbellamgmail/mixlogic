import { createDemoDispatchScenario, defaultRulesEngine } from "@dcop/copilot";
import type { CopilotSuggestion, Plant, Ticket, Truck } from "@dcop/types";

export interface TicketTrackingSnapshot {
  trackingCode: string;
  ticketId: string;
  truckId: string;
  status: Ticket["status"];
  etaMinutes: number;
  lat: number;
  lng: number;
}

export interface ApiRuntimeState {
  readonly defaultTenantId: string;
  listTodayTickets(tenantId: string): Ticket[];
  getTicketById(tenantId: string, ticketId: string): Ticket | null;
  listLiveTrucks(tenantId: string): Truck[];
  listPlantStatus(tenantId: string): Plant[];
  listPendingSuggestions(tenantId: string): CopilotSuggestion[];
  respondToSuggestion(args: {
    tenantId: string;
    suggestionId: string;
    response: "accepted" | "modified" | "ignored";
    modification?: string;
  }): CopilotSuggestion | null;
  getTicketTracking(trackingCode: string): TicketTrackingSnapshot | null;
}

function buildDemoData() {
  const now = new Date();
  const demoScenario = createDemoDispatchScenario(now);
  const tenantId = demoScenario.tenantId;
  const trucks: Truck[] = demoScenario.trucks;
  const tickets: Ticket[] = demoScenario.tickets;
  const plants: Plant[] = demoScenario.plants;
  const suggestions: CopilotSuggestion[] = defaultRulesEngine.evaluate(demoScenario);

  const tracking = new Map<string, TicketTrackingSnapshot>([
    [
      "demo-load-4829",
      {
        trackingCode: "demo-load-4829",
        ticketId: "ticket-4829",
        truckId: "truck-12",
        status: "in_transit",
        etaMinutes: 14,
        lat: trucks[0].lat,
        lng: trucks[0].lng,
      },
    ],
  ]);

  return { tenantId, trucks, tickets, plants, suggestions, tracking };
}

export function createApiRuntimeState(): ApiRuntimeState {
  const data = buildDemoData();

  return {
    defaultTenantId: data.tenantId,
    listTodayTickets(tenantId) {
      return data.tickets.filter((ticket) => ticket.tenantId === tenantId);
    },
    getTicketById(tenantId, ticketId) {
      return data.tickets.find((ticket) => ticket.tenantId === tenantId && ticket.id === ticketId) ?? null;
    },
    listLiveTrucks(tenantId) {
      return data.trucks.filter((truck) => truck.tenantId === tenantId);
    },
    listPlantStatus(tenantId) {
      return data.plants.filter((plant) => plant.tenantId === tenantId);
    },
    listPendingSuggestions(tenantId) {
      return data.suggestions.filter(
        (suggestion) => suggestion.tenantId === tenantId && suggestion.dispatcherResponse === "pending",
      );
    },
    respondToSuggestion({ tenantId, suggestionId, response, modification }) {
      const suggestion = data.suggestions.find(
        (candidate) => candidate.tenantId === tenantId && candidate.id === suggestionId,
      );

      if (!suggestion) {
        return null;
      }

      suggestion.dispatcherResponse = response;
      suggestion.dispatcherModification = modification ?? null;
      suggestion.respondedAt = new Date();

      return suggestion;
    },
    getTicketTracking(trackingCode) {
      return data.tracking.get(trackingCode) ?? null;
    },
  };
}
