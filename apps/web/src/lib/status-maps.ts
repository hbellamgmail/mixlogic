/**
 * Centralized badge variant and tone maps for order/ticket statuses.
 * Import from here instead of duplicating in every component.
 */

export const orderStatusBadgeVariant: Record<string, "secondary" | "success" | "info" | "warning" | "danger"> = {
  draft: "secondary",
  scheduled: "info",
  in_progress: "info",
  completed: "success",
  invoiced: "secondary",
  cancelled: "danger",
};

export const orderPriorityBadgeVariant: Record<string, "secondary" | "warning" | "danger"> = {
  normal: "secondary",
  rush: "warning",
  hot_load: "danger",
};

export const ticketStatusBadgeVariant: Record<string, "secondary" | "info" | "success" | "warning" | "danger"> = {
  on_hold: "warning",
  scheduled: "info",
  assigned: "info",
  batching: "info",
  loaded: "info",
  in_transit: "info",
  at_site: "success",
  pouring: "success",
  returning: "info",
  completed: "success",
  rejected: "danger",
  cancelled: "danger",
  void: "secondary",
};

export const billingStatusBadgeVariant: Record<string, "secondary" | "info" | "success" | "warning" | "danger"> = {
  unbilled: "secondary",
  ready_to_bill: "info",
  billed: "success",
  partially_billed: "warning",
  credit_issued: "warning",
  not_billable: "secondary",
  write_off: "danger",
};

export const plannedLoadStatusBadgeVariant: Record<string, "secondary" | "info" | "success" | "warning" | "danger"> = {
  planned: "secondary",
  dispatched: "info",
  in_progress: "info",
  completed: "success",
  cancelled: "danger",
};

export const plannedLoadStatusLabel: Record<string, string> = {
  planned: "Planned",
  dispatched: "Dispatched",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const orderTypeBadgeVariant: Record<string, "secondary" | "warning"> = {
  standard: "secondary",
  will_call: "warning",
};

export const orderTypeLabel: Record<string, string> = {
  standard: "Standard",
  will_call: "Will Call",
};

/** Shared cancel reasons for orders (matches ticket cancelReasonSchema). */
export const orderCancelReasons = [
  { value: "customer_request", label: "Customer Request" },
  { value: "credit_hold", label: "Credit Hold" },
  { value: "weather", label: "Weather" },
  { value: "plant_breakdown", label: "Plant Breakdown" },
  { value: "truck_unavailable", label: "Truck Unavailable" },
  { value: "dispatcher_decision", label: "Dispatcher Decision" },
  { value: "duplicate", label: "Duplicate" },
  { value: "other", label: "Other" },
] as const;

export const priorityLabels: Record<string, string> = {
  normal: "Normal",
  rush: "Rush",
  hot_load: "Hot Load",
};

/** Fill % color threshold — consistent across queue and reconciliation. */
export function fillPctBadgeVariant(pct: number): "success" | "warning" | "danger" {
  if (pct >= 95) return "success";
  if (pct >= 80) return "warning";
  return "danger";
}

/** Fill % text color class — for inline text (not badges). */
export function fillPctColorClass(pct: number): string {
  if (pct >= 95) return "text-green-600";
  if (pct >= 80) return "text-yellow-600";
  return "text-muted-foreground";
}
