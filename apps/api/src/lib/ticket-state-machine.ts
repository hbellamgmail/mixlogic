import type { Ticket, TicketOutcome } from "@dcop/types";
import type { TruckLiveStatusUpdate } from "@dcop/db";

// ---------------------------------------------------------------------------
// 1. Allowed status transitions
// ---------------------------------------------------------------------------

export type TicketStatus = Ticket["status"];

/**
 * Map of each ticket status to the set of statuses it may transition to.
 * Any transition not listed here is rejected.
 *
 * Cancellation is NOT a status transition — it's an outcome.
 * Use the cancel mutation to set outcome = "cancelled" without changing status.
 *
 * Flags (orthogonal to status):
 *   - Hold:     heldAt timestamp (blocks transitions while set)
 *   - Outcome:  outcome column (cancelled / rejected_not_billable / rejected_billable)
 *   - Void:     voidedAt timestamp + billingStatus: "not_billable"
 */
export const TICKET_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  scheduled:  ["assigned"],
  assigned:   ["batching", "scheduled"],   // can unassign back to scheduled
  batching:   ["loaded"],
  loaded:     ["in_transit"],
  in_transit: ["at_site", "returning"],    // returning = load refused en route
  at_site:    ["pouring", "returning"],    // returning = load refused at site
  pouring:    ["returning", "completed"],
  returning:  ["completed"],
  completed:  [],
};

export function isValidTransition(from: TicketStatus, to: TicketStatus): boolean {
  return (TICKET_TRANSITIONS[from] ?? []).includes(to);
}

/**
 * A ticket is terminal if it completed its physical lifecycle OR was cancelled.
 */
export function isTicketTerminal(status: TicketStatus, outcome: TicketOutcome | null): boolean {
  return status === "completed" || outcome === "cancelled";
}

// ---------------------------------------------------------------------------
// 2. Auto-timestamps per transition
// ---------------------------------------------------------------------------

/**
 * Returns the timestamp fields that should be set when transitioning to `toStatus`.
 * All timestamps are set to `now`.
 */
export function getTransitionTimestamps(
  toStatus: TicketStatus,
  now: Date = new Date(),
): Record<string, Date | null> {
  switch (toStatus) {
    case "assigned":
      return { assignedTime: now };
    case "batching":
      return { batchStartTime: now };
    case "loaded":
      return { batchEndTime: now };
    case "in_transit":
      return { departPlantTime: now };
    case "at_site":
      return { arriveAtSiteTime: now };
    case "pouring":
      return { startPourTime: now };
    case "returning":
      return { endPourTime: now, departSiteTime: now };
    case "completed":
      return { returnPlantTime: now };
    default:
      return {};
  }
}

// ---------------------------------------------------------------------------
// 3. Truck status sync — derive truck update from ticket transition
// ---------------------------------------------------------------------------

const TICKET_TO_TRUCK_STATUS: Partial<Record<TicketStatus, string>> = {
  assigned:   "idle",       // truck reserved but not yet loading
  batching:   "loading",
  loaded:     "loading",
  in_transit: "en_route",
  at_site:    "at_site",
  pouring:    "at_site",
  returning:  "returning",
  completed:  "at_plant",   // truck available again
};

/**
 * Derives the partial truck update that should be applied when a ticket
 * transitions to `toStatus`. Returns `null` if no truck update is needed.
 */
export function getTruckSyncUpdate(
  ticket: Pick<Ticket, "id" | "truckId" | "driverId" | "quantityYd">,
  toStatus: TicketStatus,
): TruckLiveStatusUpdate | null {
  if (!ticket.truckId) return null;

  const truckStatus = TICKET_TO_TRUCK_STATUS[toStatus];
  if (!truckStatus) return null;

  const isTerminal = toStatus === "completed";

  return {
    status: truckStatus,
    currentTicketId: isTerminal ? null : ticket.id,
    drumLoadedYd: isTerminal ? 0 : (toStatus === "loaded" || toStatus === "in_transit" ? ticket.quantityYd : undefined),
    driverId: isTerminal ? undefined : ticket.driverId,
    lastDispatchUpdate: new Date(),
  };
}

/**
 * Release the truck when a ticket is cancelled (outcome-based, not a status transition).
 */
export function getCancelTruckRelease(
  ticket: Pick<Ticket, "id" | "truckId">,
): TruckLiveStatusUpdate | null {
  if (!ticket.truckId) return null;
  return {
    status: "at_plant",
    currentTicketId: null,
    drumLoadedYd: 0,
    lastDispatchUpdate: new Date(),
  };
}

// ---------------------------------------------------------------------------
// 4. Determine initial ticket status on create
// ---------------------------------------------------------------------------

/**
 * Determines the initial ticket status on creation.
 * "assigned" if both truck and driver are provided, else "scheduled".
 */
export function determineInitialStatus(
  truckId?: string | null,
  driverId?: string | null,
): TicketStatus {
  return (truckId && driverId) ? "assigned" : "scheduled";
}

// ---------------------------------------------------------------------------
// 5. Billing auto-derivation
// ---------------------------------------------------------------------------

/**
 * Derives the billing status based on outcome and void state.
 * Called automatically when tickets complete, are cancelled, or are rejected.
 */
export function deriveBillingStatus(
  outcome: TicketOutcome | null,
  voidedAt: Date | null,
): string {
  if (voidedAt) return "not_billable";
  if (outcome === "cancelled") return "not_billable";
  if (outcome === "rejected_not_billable") return "not_billable";
  if (outcome === "rejected_billable") return "ready_to_bill";
  return "ready_to_bill"; // normal completion
}
