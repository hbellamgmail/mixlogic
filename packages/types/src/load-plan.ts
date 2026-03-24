import type { TicketOutcomeType, TicketStatus } from "./entities";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type PlannedLoadStatus =
  | "planned"
  | "dispatched"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface PlannedLoad {
  loadNumber: number;
  totalLoads: number;
  displayLabel: string;
  isReplacement: boolean;
  quantityYd: number;
  /** When the truck should arrive at the job site. */
  plannedArriveTime: Date;
  /** Derived status based on the matching ticket (if any). */
  status: PlannedLoadStatus;
  /** Ticket ID if this load has been dispatched. */
  ticketId: string | null;
  /** Ticket number if dispatched. */
  ticketNumber: string | null;
  /** Raw ticket status if dispatched. */
  ticketStatus: TicketStatus | null;
  /** If this load had a cancelled/voided ticket, reference it for display. */
  cancelledTicketId: string | null;
  cancelledTicketNumber: string | null;
}

export interface LoadPlanInput {
  quantityOrdered: number;
  fulfilledQuantity: number;
  loadSize: number | null;
  loadSpacingMin: number | null;
  requestedTime: Date;
}

export interface LoadPlanTicketInfo {
  id: string;
  ticketNumber: string;
  loadNumber: number | null;
  status: TicketStatus;
  quantityYd: number;
  outcomeType: TicketOutcomeType | null;
  voidedAt: Date | null;
}

export interface LoadPlanResult {
  loads: PlannedLoad[];
  totalLoads: number;
  totalQuantity: number;
  effectiveLoadSize: number;
  effectiveSpacing: number;
  dispatchedCount: number;
  remainingCount: number;
}

/* ------------------------------------------------------------------ */
/*  Defaults                                                           */
/* ------------------------------------------------------------------ */

export const DEFAULT_LOAD_SIZE_YD = 10;
export const DEFAULT_LOAD_SPACING_MIN = 15;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const DISPATCHED_ONLY_STATUSES: ReadonlySet<string> = new Set([
  "scheduled", "assigned",
]);

function isCancelledLoad(ticket: Pick<LoadPlanTicketInfo, "outcomeType">): boolean {
  return ticket.outcomeType === "cancelled";
}

function isPipelineTicket(ticket: Pick<LoadPlanTicketInfo, "status" | "outcomeType" | "voidedAt">): boolean {
  return !ticket.voidedAt && ticket.outcomeType === null && ticket.status !== "completed";
}

function deriveLoadStatus(ticket: Pick<LoadPlanTicketInfo, "status" | "outcomeType">): PlannedLoadStatus {
  if (isCancelledLoad(ticket)) return "cancelled";
  if (ticket.status === "completed") return "completed";
  if (DISPATCHED_ONLY_STATUSES.has(ticket.status)) return "dispatched";
  return "in_progress";
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

/* ------------------------------------------------------------------ */
/*  Core function                                                      */
/* ------------------------------------------------------------------ */

/**
 * Compute a load schedule from an order's fields and its existing tickets.
 *
 * Pure function — no DB, no side effects. Safe to run on both server and client.
 */
export function computeLoadPlan(
  input: LoadPlanInput,
  tickets: LoadPlanTicketInfo[],
): LoadPlanResult {
  const effectiveLoadSize = Math.max(1, input.loadSize ?? DEFAULT_LOAD_SIZE_YD);
  const effectiveSpacing = input.loadSpacingMin ?? DEFAULT_LOAD_SPACING_MIN;
  const totalLoads = Math.ceil(input.quantityOrdered / effectiveLoadSize);
  const highestExistingLoadNumber = tickets.reduce(
    (max, ticket) => Math.max(max, ticket.loadNumber ?? 0),
    0,
  );

  // Build two maps: active tickets and cancelled tickets by loadNumber.
  // Cancelled loads remain historical rows; replacement loads are modeled as extra rows.
  const activeByLoad = new Map<number, LoadPlanTicketInfo>();
  const cancelledByLoad = new Map<number, LoadPlanTicketInfo>();

  for (const t of tickets) {
    if (t.loadNumber == null) continue;
    if (isCancelledLoad(t)) {
      cancelledByLoad.set(t.loadNumber, t);
    } else {
      activeByLoad.set(t.loadNumber, t);
    }
  }

  const pipelineQty = tickets.reduce((sum, ticket) => (
    sum + (isPipelineTicket(ticket) ? ticket.quantityYd : 0)
  ), 0);
  const basePlannedQty = Array.from({ length: totalLoads }, (_, idx) => idx + 1).reduce((sum, loadNumber) => {
    if (activeByLoad.has(loadNumber) || cancelledByLoad.has(loadNumber)) return sum;
    const isLast = loadNumber === totalLoads;
    const quantityYd = isLast
      ? input.quantityOrdered - effectiveLoadSize * (totalLoads - 1)
      : effectiveLoadSize;
    return sum + quantityYd;
  }, 0);
  const remainingAfterBaseCoverage = Math.max(
    0,
    input.quantityOrdered - input.fulfilledQuantity - pipelineQty - basePlannedQty,
  );
  const extraLoadsNeeded = Math.ceil(remainingAfterBaseCoverage / effectiveLoadSize);
  const renderedLoadCount = Math.max(totalLoads, highestExistingLoadNumber) + extraLoadsNeeded;

  const loads: PlannedLoad[] = [];
  for (let i = 1; i <= renderedLoadCount; i++) {
    const isReplacement = i > totalLoads;
    const activeTicket = activeByLoad.get(i) ?? null;
    const cancelledTicket = !activeTicket ? (cancelledByLoad.get(i) ?? null) : null;
    const isLastBaseLoad = i === totalLoads;
    const replacementIndex = Math.max(0, i - totalLoads);

    let quantityYd: number;
    if (!isReplacement) {
      quantityYd = isLastBaseLoad
        ? input.quantityOrdered - effectiveLoadSize * (totalLoads - 1)
        : effectiveLoadSize;
    } else {
      const plannedReplacementQty = Math.max(
        0,
        Math.min(effectiveLoadSize, remainingAfterBaseCoverage - effectiveLoadSize * (replacementIndex - 1)),
      );
      quantityYd = activeTicket?.quantityYd ?? cancelledTicket?.quantityYd ?? plannedReplacementQty;
    }

    const plannedArriveTime = addMinutes(input.requestedTime, (i - 1) * effectiveSpacing);

    const status: PlannedLoadStatus = activeTicket
      ? deriveLoadStatus(activeTicket)
      : cancelledTicket
        ? "cancelled"
        : "planned";

    loads.push({
      loadNumber: i,
      totalLoads,
      displayLabel: isReplacement ? `R${replacementIndex}` : `${i}/${totalLoads}`,
      isReplacement,
      quantityYd,
      plannedArriveTime,
      status,
      ticketId: activeTicket?.id ?? null,
      ticketNumber: activeTicket?.ticketNumber ?? null,
      ticketStatus: activeTicket?.status ?? null,
      cancelledTicketId: cancelledTicket?.id ?? null,
      cancelledTicketNumber: cancelledTicket?.ticketNumber ?? null,
    });
  }

  const dispatchedCount = loads.filter((load) => load.status !== "planned" && load.status !== "cancelled").length;
  const remainingCount = loads.filter((load) => load.status === "planned").length;

  return {
    loads,
    totalLoads,
    totalQuantity: input.quantityOrdered,
    effectiveLoadSize,
    effectiveSpacing,
    dispatchedCount,
    remainingCount,
  };
}
