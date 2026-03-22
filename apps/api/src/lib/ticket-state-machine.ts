import type {
  BillingStatus,
  Ticket,
  TicketOutcome,
  TicketOutcomeType,
  TicketResponsibility,
} from "@dcop/types";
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
 * Use the cancel mutation to set outcomeType = "cancelled" without changing status.
 *
 * Flags (orthogonal to status):
 *   - Hold:     heldAt timestamp (blocks transitions while set)
 *   - Outcome:  outcomeType + responsibility (with legacy outcome kept temporarily for compatibility)
 *   - Void:     voidedAt timestamp + billingStatus: "not_billable"
 */
export const TICKET_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  scheduled:  ["assigned"],
  assigned:   ["batching", "scheduled"],   // can unassign back to scheduled
  batching:   ["loaded"],
  loaded:     ["in_transit"],
  in_transit: ["at_site", "returning"],    // returning = load refused en route
  at_site:    ["pouring", "returning"],    // returning = load refused at site
  pouring:    ["washing", "returning", "completed"],  // washing is optional
  washing:    ["returning"],
  returning:  ["at_plant", "completed"],   // at_plant is optional
  at_plant:   ["completed"],
  completed:  [],
};

export function isValidTransition(from: TicketStatus, to: TicketStatus): boolean {
  return (TICKET_TRANSITIONS[from] ?? []).includes(to);
}

/**
 * Resolve the effective V1 outcome type, preferring additive fields and
 * falling back to the legacy outcome enum during the transition period.
 */
export function getEffectiveOutcomeType(
  ticket: Pick<Ticket, "outcomeType" | "outcome">,
): TicketOutcomeType | null {
  if (ticket.outcomeType) return ticket.outcomeType;

  switch (ticket.outcome) {
    case "cancelled":
      return "cancelled";
    case "rejected_not_billable":
    case "rejected_billable":
    case "rejected_disputed":
      return "rejected";
    default:
      return null;
  }
}

/**
 * Resolve the effective V1 responsibility, preferring additive fields and
 * falling back to the legacy outcome enum during the transition period.
 */
export function getEffectiveResponsibility(
  ticket: Pick<Ticket, "responsibility" | "outcome">,
): TicketResponsibility {
  if (ticket.responsibility) return ticket.responsibility;

  switch (ticket.outcome) {
    case "rejected_not_billable":
      return "producer";
    case "rejected_billable":
      return "customer";
    case "rejected_disputed":
      return "disputed";
    case "cancelled":
    default:
      return "none";
  }
}

/**
 * Compatibility mapper for legacy clients that still consume `outcome`.
 * `returned` is temporarily represented as a rejection-shaped outcome with
 * equivalent billing semantics until the API/UI move fully to V1 fields.
 */
export function getLegacyOutcome(
  outcomeType: TicketOutcomeType | null,
  responsibility: TicketResponsibility | null,
): TicketOutcome | null {
  if (!outcomeType) return null;
  if (outcomeType === "cancelled") return "cancelled";

  switch (responsibility) {
    case "customer":
      return "rejected_billable";
    case "disputed":
      return "rejected_disputed";
    case "producer":
    case "none":
    case null:
    default:
      return "rejected_not_billable";
  }
}

export function hasCancelledOutcome(
  ticket: Pick<Ticket, "outcomeType" | "outcome">,
): boolean {
  return getEffectiveOutcomeType(ticket) === "cancelled";
}

/**
 * A ticket is terminal if it completed its physical lifecycle OR was cancelled.
 */
export function isTicketTerminal(
  ticket: Pick<Ticket, "status" | "outcomeType" | "outcome">,
): boolean {
  return ticket.status === "completed" || hasCancelledOutcome(ticket);
}

// ---------------------------------------------------------------------------
// 2. Auto-timestamps per transition
// ---------------------------------------------------------------------------

/**
 * Returns the timestamp fields that should be set when transitioning.
 * `fromStatus` is needed because skippable states (washing, at_plant)
 * affect which timestamps are set on downstream transitions.
 */
export function getTransitionTimestamps(
  fromStatus: TicketStatus,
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
    case "washing":
      // Pour ended, washing started
      return { endPourTime: now };
    case "returning":
      // Only set endPourTime if washing was skipped (coming from pouring)
      if (fromStatus === "pouring") {
        return { endPourTime: now, departSiteTime: now };
      }
      return { departSiteTime: now };
    case "at_plant":
      return { returnPlantTime: now };
    case "completed":
      // Only set returnPlantTime if at_plant was skipped (coming from returning)
      if (fromStatus === "returning") {
        return { returnPlantTime: now };
      }
      return {};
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
  washing:    "at_site",    // truck still at job site during wash
  returning:  "returning",
  at_plant:   "at_plant",   // truck back at plant, not yet released
  completed:  "at_plant",   // truck fully available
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
// 5. Billing lock check
// ---------------------------------------------------------------------------

const LOCKED_BILLING = new Set(["billed", "partially_billed", "credit_issued", "write_off"]);

/**
 * Returns true if billing has been manually advanced past auto-derived state.
 * When locked, the dispatcher cannot modify the ticket outcome.
 */
export function isBillingLocked(billingStatus: string): boolean {
  return LOCKED_BILLING.has(billingStatus);
}

// ---------------------------------------------------------------------------
// 6. Billing auto-derivation
// ---------------------------------------------------------------------------

/**
 * Derives the billing status from V1 exception fields and void state.
 * Called automatically when tickets complete or their exception state changes.
 */
export function deriveBillingStatus(
  args: {
    outcomeType: TicketOutcomeType | null;
    responsibility: TicketResponsibility | null;
    voidedAt: Date | null;
  },
): BillingStatus {
  if (args.voidedAt) return "not_billable";
  if (args.outcomeType === null) return "ready_to_bill";
  if (args.outcomeType === "cancelled") return "not_billable";

  switch (args.responsibility) {
    case "producer":
      return "not_billable";
    case "customer":
      return "ready_to_bill";
    case "disputed":
      return "review_required";
    case "none":
    case null:
    default:
      return "review_required";
  }
}
