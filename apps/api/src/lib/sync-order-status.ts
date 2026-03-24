import type { Ticket } from "@dcop/types";

import {
  getEffectiveOutcomeType,
  getTicketPipelineQuantity,
  getTotalFulfilledQuantity,
  hasCancelledOutcome,
  isTicketInPipeline,
} from "./ticket-state-machine";

/** Physical statuses that mean concrete execution has begun. */
const EXECUTION_TICKET_STATUSES = new Set([
  "batching",
  "loaded",
  "in_transit",
  "at_site",
  "pouring",
  "washing",
  "returning",
  "at_plant",
]);

/** Statuses that are queued or truck-reserved but not yet materially committed. */
const PRE_DISPATCH_TICKET_STATUSES = new Set([
  "scheduled",
  "assigned",
]);

type TicketRow = Pick<Ticket, "status" | "outcomeType" | "voidedAt" | "quantityYd" | "fulfilledQuantityYd">;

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
 *  - Fulfilled quantity meeting the ordered quantity → order "completed"
 *  - Any material execution in flight → order "in_progress"
 *  - All tickets terminal and nothing fulfilled, all cancelled/voided → order "cancelled"
 *  - Pre-dispatch tickets only, with no meaningful execution yet → order "scheduled"
 *  - Any remaining shortfall after current tickets close → order "in_progress"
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

  const fulfilledQty = getTotalFulfilledQuantity(tickets);
  const quantityInPipeline = tickets.reduce(
    (sum, ticket) => sum + getTicketPipelineQuantity(ticket),
    0,
  );
  const remainingQty = Math.max(0, order.quantityOrdered - fulfilledQty - quantityInPipeline);

  const hasExecutionInProgress = tickets.some((ticket) =>
    !ticket.voidedAt &&
    getEffectiveOutcomeType(ticket) === null &&
    EXECUTION_TICKET_STATUSES.has(ticket.status),
  );
  const hasPreDispatchCoverage = tickets.some((ticket) =>
    !ticket.voidedAt &&
    getEffectiveOutcomeType(ticket) === null &&
    PRE_DISPATCH_TICKET_STATUSES.has(ticket.status),
  );
  const allTerminal = tickets.every((t) => isTerminalTicket(t));
  const allCancelledOrVoided = tickets.every((ticket) =>
    !!ticket.voidedAt || hasCancelledOutcome(ticket),
  );
  const hasMeaningfulExecution = fulfilledQty > 0 || tickets.some((ticket) =>
    !ticket.voidedAt && (
      EXECUTION_TICKET_STATUSES.has(ticket.status) ||
      ["returned", "rejected"].includes(getEffectiveOutcomeType(ticket) ?? "")
    ),
  );

  let newStatus: string | null = null;

  if (fulfilledQty >= order.quantityOrdered) {
    if (order.status !== "completed") newStatus = "completed";
  } else if (hasExecutionInProgress) {
    if (order.status !== "in_progress") newStatus = "in_progress";
  } else if (allTerminal) {
    if (fulfilledQty <= 0 && allCancelledOrVoided) {
      if (order.status !== "cancelled") newStatus = "cancelled";
    } else if (remainingQty > 0) {
      if (order.status !== "in_progress") newStatus = "in_progress";
    }
  } else if (hasPreDispatchCoverage && !hasMeaningfulExecution) {
    if (order.status !== "scheduled") newStatus = "scheduled";
  } else if ((remainingQty > 0 && quantityInPipeline > 0) || tickets.some((ticket) => isTicketInPipeline(ticket))) {
    if (hasMeaningfulExecution && order.status !== "in_progress") newStatus = "in_progress";
  }

  if (newStatus) {
    await repos.order.update(orderId, tenantId, { status: newStatus });
  }
}
