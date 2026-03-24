import type { Ticket } from "@dcop/types";

import { hasCancelledOutcome } from "./ticket-state-machine";

/** Statuses that mean the order is actively being worked on. */
const ACTIVE_TICKET_STATUSES = new Set([
  "assigned", "batching", "loaded", "in_transit", "at_site", "pouring", "washing", "returning", "at_plant",
]);

type TicketRow = Pick<Ticket, "status" | "outcomeType" | "voidedAt">;

/** A ticket is terminal if it completed its physical lifecycle OR has outcomeType = cancelled. */
function isTerminalTicket(t: TicketRow): boolean {
  return t.status === "completed" || hasCancelledOutcome(t);
}

/**
 * Derives and applies the correct order status based on the current state of
 * all tickets belonging to that order. Called as a side-effect after any ticket
 * status/outcome change (create, transition, cancel, markReturned, markRejected).
 *
 * Rules:
 *  - Any ticket in an active status (not cancelled) → order "in_progress"
 *  - All tickets terminal + quantityDelivered >= quantityOrdered → order "completed"
 *  - All tickets cancelled (none completed non-voided) → order "cancelled"
 *  - Tickets exist but none active, some scheduled → order "scheduled"
 *
 * Note: voided tickets (voidedAt set) are excluded from completed count
 * but still count as terminal for "all done?" check.
 */
export async function syncOrderStatus(
  orderId: string,
  tenantId: string,
  repos: { order: { getById: Function; update: Function }; ticket: { listByOrder: Function } },
) {
  const order = await repos.order.getById(orderId, tenantId);
  if (!order) return;

  // Don't auto-transition invoiced orders
  if (order.status === "invoiced") return;

  const tickets: TicketRow[] = await repos.ticket.listByOrder(orderId, tenantId);
  if (tickets.length === 0) return; // no tickets yet, nothing to derive

  // Active = ticket is in a physical-flow status AND not cancelled
  const hasActive = tickets.some((t) => ACTIVE_TICKET_STATUSES.has(t.status) && !hasCancelledOutcome(t));
  const allTerminal = tickets.every((t) => isTerminalTicket(t));
  // A voided ticket or cancelled-outcome ticket doesn't count as "completed" for order purposes
  const hasCompleted = tickets.some((t) =>
    t.status === "completed" && !t.voidedAt && !hasCancelledOutcome(t),
  );
  const hasScheduled = tickets.some((t) => t.status === "scheduled" && !hasCancelledOutcome(t));

  let newStatus: string | null = null;

  if (hasActive) {
    // At least one ticket is being worked on
    if (order.status !== "in_progress") newStatus = "in_progress";
  } else if (allTerminal) {
    if (hasCompleted && order.quantityDelivered >= order.quantityOrdered) {
      // All done, quantity met
      if (order.status !== "completed") newStatus = "completed";
    } else if (!hasCompleted) {
      // All tickets cancelled or voided, none actually completed
      if (order.status !== "cancelled") newStatus = "cancelled";
    }
    // If has completed but quantity not met, leave as-is (may need more loads)
  } else if (hasScheduled && !hasActive) {
    // Tickets exist and are ready for dispatch
    if (order.status === "draft") newStatus = "scheduled";
  }

  if (newStatus) {
    await repos.order.update(orderId, tenantId, { status: newStatus });
  }
}
