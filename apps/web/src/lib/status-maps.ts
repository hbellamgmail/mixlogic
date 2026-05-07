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
  scheduled: "info",
  assigned: "info",
  batching: "info",
  loaded: "info",
  in_transit: "info",
  at_site: "success",
  pouring: "success",
  washing: "success",
  returning: "info",
  at_plant: "info",
  completed: "success",
};

export const billingStatusBadgeVariant: Record<string, "secondary" | "info" | "success" | "warning" | "danger"> = {
  unbilled: "secondary",
  ready_to_bill: "info",
  billed: "success",
  partially_billed: "warning",
  credit_issued: "warning",
  not_billable: "secondary",
  write_off: "danger",
  review_required: "warning",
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

/** Shared reject reasons for tickets (matches RejectReason entity type). */
export const rejectReasons = [
  { value: "slump_out_of_spec", label: "Slump Out of Spec" },
  { value: "wrong_mix", label: "Wrong Mix" },
  { value: "temperature_out_of_spec", label: "Temperature Out of Spec" },
  { value: "drum_time_exceeded", label: "Drum Time Exceeded" },
  { value: "contamination", label: "Contamination" },
  { value: "air_content_out_of_spec", label: "Air Content Out of Spec" },
  { value: "customer_not_ready", label: "Customer Not Ready" },
  { value: "duplicate_delivery", label: "Duplicate Delivery" },
  { value: "other", label: "Other" },
] as const;

/** Shared return reasons for tickets (matches ReturnReason entity type). */
export const returnReasons = [
  { value: "over_ordered", label: "Over Ordered" },
  { value: "site_not_ready", label: "Site Not Ready" },
  { value: "customer_cancelled", label: "Customer Cancelled" },
  { value: "mix_rejected", label: "Mix Rejected" },
  { value: "drum_time_exceeded", label: "Drum Time Exceeded" },
  { value: "weather", label: "Weather" },
  { value: "equipment_failure", label: "Equipment Failure" },
  { value: "access_blocked", label: "Access Blocked" },
  { value: "other", label: "Other" },
] as const;

/** Shared return dispositions for tickets (matches ReturnDisposition entity type). */
export const returnDispositions = [
  { value: "pending", label: "Pending" },
  { value: "reclaimed", label: "Reclaimed" },
  { value: "ecology_blocks", label: "Ecology Blocks" },
  { value: "washout_pit", label: "Washout Pit" },
  { value: "reused", label: "Reused" },
  { value: "disposed", label: "Disposed" },
] as const;

/** Dispatcher-facing responsibility options for returned/rejected loads. */
export const responsibilityOptions = [
  { value: "producer", label: "Producer" },
  { value: "customer", label: "Customer" },
  { value: "disputed", label: "Disputed" },
] as const;

export function cancelReasonLabel(value: string): string {
  return orderCancelReasons.find((r) => r.value === value)?.label ?? value;
}

export function returnReasonLabel(value: string): string {
  return returnReasons.find((r) => r.value === value)?.label ?? value;
}

export function returnDispositionLabel(value: string): string {
  return returnDispositions.find((r) => r.value === value)?.label ?? value;
}

export function rejectReasonLabel(value: string): string {
  return rejectReasons.find((r) => r.value === value)?.label ?? value;
}

/* ------------------------------------------------------------------ */
/*  Pricing                                                            */
/* ------------------------------------------------------------------ */

export const priceStatusBadgeVariant: Record<string, "success" | "secondary"> = {
  active: "success",
  draft: "secondary",
};

export const priceScopeLabel: Record<string, string> = {
  base: "Base",
  area: "Area",
  plant: "Plant",
  customer: "Customer",
  project: "Project",
};

export const priceProductTypeLabel: Record<string, string> = {
  mix: "Mix",
  additive: "Additive",
  extra: "Extra",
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
