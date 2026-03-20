/** Terminal ticket statuses — a ticket in one of these states won't change further. */
const TERMINAL_TICKET_STATUSES = new Set(["completed", "cancelled"]);

/** Statuses that mean the order is actively being worked on. */
const ACTIVE_TICKET_STATUSES = new Set([
  "assigned", "batching", "loaded", "in_transit", "at_site", "pouring", "returning",
]);

/**
 * Derives and applies the correct order status based on the current state of
 * all tickets belonging to that order. Called as a side-effect after any ticket
 * status change (create, transition, cancel).
 *
 * Rules:
 *  - Any ticket in an active status → order "in_progress"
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

  const tickets = await repos.ticket.listByOrder(orderId, tenantId);
  if (tickets.length === 0) return; // no tickets yet, nothing to derive

  const hasActive = tickets.some((t: { status: string }) => ACTIVE_TICKET_STATUSES.has(t.status));
  const allTerminal = tickets.every((t: { status: string }) => TERMINAL_TICKET_STATUSES.has(t.status));
  // A voided ticket doesn't count as "completed" for order completion purposes
  const hasCompleted = tickets.some((t: { status: string; voidedAt?: Date | null }) =>
    t.status === "completed" && !t.voidedAt,
  );
  const hasScheduled = tickets.some((t: { status: string }) => t.status === "scheduled");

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
