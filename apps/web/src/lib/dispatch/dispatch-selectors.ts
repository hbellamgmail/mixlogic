import type {
  DispatchNextLoadViewModel,
  DispatchOrderState,
  FleetSidebarTruckViewModel,
  Order,
  Ticket,
  TicketStatus,
} from "@dcop/types";
import { getEffectiveTicketOutcomeType } from "@dcop/types";

import { dateStrInTimezone, formatTime } from "../format";

const ACTIVE_PIPELINE_STATUSES = new Set<TicketStatus>([
  "scheduled",
  "assigned",
  "batching",
  "loaded",
  "in_transit",
  "at_site",
  "pouring",
  "returning",
]);

const NEEDS_TRUCK_STATUSES = new Set<TicketStatus>(["scheduled", "assigned"]);

const TERMINAL_ORDER_STATUSES = new Set<Order["status"]>(["completed", "cancelled", "invoiced"]);

export interface DispatchPipelineSummary {
  quantityInPipeline: number;
  quantityRemaining: number;
  hasUnassignedQueuedTicket: boolean;
  nextLoad: DispatchNextLoadViewModel | null;
}

export function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seenIds = new Set<string>();
  return items.filter((item) => {
    if (seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  });
}

export function getDispatchToday(timezone?: string | null, now: Date | string = new Date()): string {
  return dateStrInTimezone(now, timezone);
}

export function getTicketLateMinutes(
  ticket: Pick<Ticket, "scheduledTime" | "status">,
  now: Date | string = new Date(),
): number | null {
  if (!NEEDS_TRUCK_STATUSES.has(ticket.status)) return null;

  const scheduledAt = new Date(ticket.scheduledTime).getTime();
  const current = typeof now === "string" ? new Date(now).getTime() : now.getTime();
  const diff = Math.round((current - scheduledAt) / 60_000);
  return diff > 0 ? diff : null;
}

export function isTicketNeedingTruck(
  ticket: Pick<Ticket, "status" | "truckId" | "outcomeType" | "voidedAt">,
): boolean {
  return (
    NEEDS_TRUCK_STATUSES.has(ticket.status) &&
    !ticket.truckId &&
    !ticket.voidedAt &&
    getEffectiveTicketOutcomeType(ticket) == null
  );
}

export function getDispatchPipelineSummary(
  order: Pick<
    Order,
    | "status"
    | "quantityOrdered"
    | "quantityDelivered"
    | "loadSize"
    | "loadSpacingMin"
    | "requestedTime"
  >,
  tickets: readonly Pick<
    Ticket,
    | "status"
    | "voidedAt"
    | "outcomeType"
    | "quantityYd"
    | "loadNumber"
    | "totalLoads"
    | "scheduledTime"
    | "truckId"
  >[],
  timezone?: string | null,
): DispatchPipelineSummary {
  const quantityInPipeline = tickets.reduce((sum, ticket) => {
    const outcomeType = getEffectiveTicketOutcomeType(ticket);
    const isPipelineTicket =
      ACTIVE_PIPELINE_STATUSES.has(ticket.status) &&
      !ticket.voidedAt &&
      outcomeType == null &&
      ticket.status !== "completed";
    return sum + (isPipelineTicket ? ticket.quantityYd : 0);
  }, 0);

  const quantityRemaining = Math.max(0, order.quantityOrdered - order.quantityDelivered - quantityInPipeline);
  const hasUnassignedQueuedTicket = tickets.some((ticket) =>
    isTicketNeedingTruck(ticket as Pick<Ticket, "status" | "truckId" | "outcomeType" | "voidedAt">),
  );

  if (TERMINAL_ORDER_STATUSES.has(order.status) || quantityRemaining <= 0) {
    return {
      quantityInPipeline,
      quantityRemaining,
      hasUnassignedQueuedTicket,
      nextLoad: null,
    };
  }

  const loadSize = order.loadSize ?? 10;
  const totalLoads = Math.max(1, Math.ceil(order.quantityOrdered / loadSize));
  const existingLoadNumbers = tickets
    .map((ticket) => ticket.loadNumber)
    .filter((loadNumber): loadNumber is number => loadNumber != null);
  const nextLoadNumber = existingLoadNumbers.length > 0
    ? Math.max(...existingLoadNumbers) + 1
    : 1;
  const spacingMs = (order.loadSpacingMin ?? 15) * 60_000;
  const scheduledTime = new Date(
    new Date(order.requestedTime).getTime() + (nextLoadNumber - 1) * spacingMs,
  );

  return {
    quantityInPipeline,
    quantityRemaining,
    hasUnassignedQueuedTicket,
    nextLoad: {
      loadNumber: nextLoadNumber,
      totalLoads,
      loadLabel: formatDispatchLoadLabel(nextLoadNumber, totalLoads),
      quantityYd: Math.min(loadSize, quantityRemaining),
      scheduledTime,
      scheduledTimeLabel: formatTime(scheduledTime, timezone),
    },
  };
}

export function getDispatchOrderState(
  order: Pick<Order, "status" | "orderType" | "releasedAt" | "heldAt">,
  pipeline: Pick<DispatchPipelineSummary, "quantityRemaining" | "hasUnassignedQueuedTicket">,
): { dispatchState: DispatchOrderState; dispatchBlockReason: string | null } {
  if (TERMINAL_ORDER_STATUSES.has(order.status) || pipeline.quantityRemaining <= 0) {
    return {
      dispatchState: "covered",
      dispatchBlockReason: "Order already fully covered by delivered and in-pipeline quantity.",
    };
  }

  if (order.orderType === "will_call" && !order.releasedAt) {
    return {
      dispatchState: "blocked",
      dispatchBlockReason: "Release will-call order before dispatch.",
    };
  }

  if (order.heldAt) {
    return {
      dispatchState: "blocked",
      dispatchBlockReason: "Order is on hold.",
    };
  }

  if (pipeline.hasUnassignedQueuedTicket) {
    return {
      dispatchState: "needs_truck",
      dispatchBlockReason: "Existing scheduled load still needs a truck.",
    };
  }

  return {
    dispatchState: "ready",
    dispatchBlockReason: null,
  };
}

export function shouldIncludeFleetTruck(
  truck: Pick<FleetSidebarTruckViewModel, "homePlantId" | "assignedPlantId">,
  selectedPlantId: string | null,
): boolean {
  if (!selectedPlantId) return true;
  return truck.homePlantId === selectedPlantId || truck.assignedPlantId === selectedPlantId;
}

function formatDispatchLoadLabel(loadNumber?: number | null, totalLoads?: number | null): string {
  if (!loadNumber) return "—";
  if (totalLoads && loadNumber > totalLoads) return `R${loadNumber - totalLoads}`;
  if (totalLoads) return `${loadNumber}/${totalLoads}`;
  return `#${loadNumber}`;
}
