import type { TicketOutcome, TicketOutcomeType, TicketStatus } from "./entities";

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
  loadSize: number | null;
  loadSpacingMin: number | null;
  requestedTime: Date;
}

export interface LoadPlanTicketInfo {
  id: string;
  ticketNumber: string;
  loadNumber: number | null;
  status: TicketStatus;
  outcomeType?: TicketOutcomeType | null;
  outcome: TicketOutcome | null;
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

function isCancelledLoad(ticket: Pick<LoadPlanTicketInfo, "outcomeType" | "outcome">): boolean {
  return ticket.outcomeType === "cancelled" || (ticket.outcomeType == null && ticket.outcome === "cancelled");
}

function deriveLoadStatus(ticket: Pick<LoadPlanTicketInfo, "status" | "outcomeType" | "outcome">): PlannedLoadStatus {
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

  // Build two maps: active tickets and cancelled tickets by loadNumber.
  // Cancelled/voided loads become re-dispatchable ("planned") with history.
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

  let dispatchedCount = 0;
  const loads: PlannedLoad[] = [];

  for (let i = 1; i <= totalLoads; i++) {
    const isLast = i === totalLoads;
    const quantityYd = isLast
      ? input.quantityOrdered - effectiveLoadSize * (totalLoads - 1)
      : effectiveLoadSize;

    const plannedArriveTime = addMinutes(input.requestedTime, (i - 1) * effectiveSpacing);

    const activeTicket = activeByLoad.get(i) ?? null;
    const cancelledTicket = !activeTicket ? (cancelledByLoad.get(i) ?? null) : null;

    const status: PlannedLoadStatus = activeTicket
      ? deriveLoadStatus(activeTicket)
      : "planned";

    if (status !== "planned") dispatchedCount++;

    loads.push({
      loadNumber: i,
      totalLoads,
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

  return {
    loads,
    totalLoads,
    totalQuantity: input.quantityOrdered,
    effectiveLoadSize,
    effectiveSpacing,
    dispatchedCount,
    remainingCount: totalLoads - dispatchedCount,
  };
}
