import { z } from "zod";

export const ticketStatusSchema = z.enum([
  "scheduled", "assigned",
  "batching", "loaded", "in_transit", "at_site",
  "pouring", "washing", "returning", "at_plant", "completed",
]);

export const ticketOutcomeTypeSchema = z.enum([
  "cancelled",
  "returned",
  "rejected",
]);

export const ticketResponsibilitySchema = z.enum([
  "none",
  "producer",
  "customer",
  "disputed",
]);

export const billingStatusSchema = z.enum([
  "unbilled", "ready_to_bill", "billed", "partially_billed",
  "credit_issued", "not_billable", "write_off", "review_required",
]);

export const ticketLineTypeSchema = z.enum(["primary", "additive", "extra"]);
export const ticketLineSourceSchema = z.enum([
  "order_line",
  "auto_applied",
  "manual",
  "adapter",
  "batch_import",
]);

export const returnReasonSchema = z.enum([
  "over_ordered", "site_not_ready", "customer_cancelled",
  "mix_rejected", "drum_time_exceeded", "weather",
  "equipment_failure", "access_blocked", "other",
]);

export const returnDispositionSchema = z.enum([
  "reclaimed", "ecology_blocks", "washout_pit",
  "reused", "disposed", "pending",
]);

export const rejectReasonSchema = z.enum([
  "slump_out_of_spec", "wrong_mix", "temperature_out_of_spec",
  "drum_time_exceeded", "contamination", "air_content_out_of_spec",
  "customer_not_ready", "duplicate_delivery", "other",
]);

export const cancelReasonSchema = z.enum([
  "customer_request", "credit_hold", "weather",
  "plant_breakdown", "truck_unavailable", "dispatcher_decision",
  "duplicate", "other",
]);

import { quantityUnitSchema } from "./order-schemas";

export const ticketCreateSchema = z.object({
  // Identity
  externalId: z.string().min(1).max(100).optional(),

  // Relationships
  orderId: z.string().min(1),
  customerId: z.string().min(1),
  projectId: z.string().nullable().optional(),
  plantId: z.string().min(1),
  truckId: z.string().min(1).nullable().optional(),
  driverId: z.string().nullable().optional(),
  // Optional — server derives from the order's primary order_line if omitted.
  mixId: z.string().min(1).optional(),
  primaryOrderLineId: z.string().min(1).optional(),
  plantMixId: z.string().nullable().optional(),

  // Load info
  loadNumber: z.number().int().min(1),
  totalLoads: z.number().int().min(1),
  quantityYd: z.number().min(0),
  quantityOrdered: z.number().min(0).nullable().optional(),
  quantityUnit: quantityUnitSchema.default("yd"),

  // Status
  status: ticketStatusSchema.default("scheduled"),
  billingStatus: billingStatusSchema.default("unbilled"),
  outcomeType: ticketOutcomeTypeSchema.nullable().optional(),
  responsibility: ticketResponsibilitySchema.nullable().optional(),

  // Scheduling
  scheduledTime: z.coerce.date(),

  // AI-native
  createdBy: z.enum(["manual", "copilot_suggested", "copilot_modified", "copilot_auto", "imported"]).default("manual"),
  copilotReasoning: z.string().nullable().optional(),
  copilotConfidence: z.number().min(0).max(1).nullable().optional(),
  dispatcherOverride: z.boolean().default(false),
  overrideDetails: z.string().nullable().optional(),

  // Predictions
  predictedEtaToSite: z.number().int().nullable().optional(),
  predictedDrumTime: z.number().int().nullable().optional(),
  predictedWaitAtSite: z.number().int().nullable().optional(),
  predictedRoundTrip: z.number().int().nullable().optional(),

  // ASTM C94
  timeLimitForDischarge: z.number().int().nullable().optional(),

  // Notes
  notes: z.string().max(5000).nullable().optional(),
});

export const ticketLineCreateSchema = z.object({
  lineType: ticketLineTypeSchema,
  orderLineId: z.string().min(1).nullable().optional(),
  projectLineId: z.string().min(1).nullable().optional(),
  productId: z.string().min(1),
  productCodeSnapshot: z.string().nullable().optional(),
  productNameSnapshot: z.string().nullable().optional(),
  plannedQty: z.number().min(0).nullable().optional(),
  shippedQty: z.number().min(0).nullable().optional(),
  dischargedQty: z.number().min(0).nullable().optional(),
  returnedQty: z.number().min(0).nullable().optional(),
  billableQty: z.number().min(0).nullable().optional(),
  unit: z.string().min(1).max(20),
  unitPrice: z.number().min(0).nullable().optional(),
  amount: z.number().min(0).nullable().optional(),
  source: ticketLineSourceSchema.default("order_line"),
  waived: z.boolean().default(false),
  notes: z.string().max(2000).nullable().optional(),
});

export const ticketLineUpdateSchema = z.object({
  plannedQty: z.number().min(0).nullable().optional(),
  shippedQty: z.number().min(0).nullable().optional(),
  dischargedQty: z.number().min(0).nullable().optional(),
  returnedQty: z.number().min(0).nullable().optional(),
  billableQty: z.number().min(0).nullable().optional(),
  unitPrice: z.number().min(0).nullable().optional(),
  amount: z.number().min(0).nullable().optional(),
  waived: z.boolean().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const ticketUpdateSchema = z.object({
  // Allow updating all create fields
  ...ticketCreateSchema.partial().shape,

  // Batch data (comes from batch plant)
  quantityBatched: z.number().min(0).nullable().optional(),
  quantityDischarged: z.number().min(0).nullable().optional(),
  quantityReturned: z.number().min(0).nullable().optional(),
  fulfilledQuantityYd: z.number().min(0).nullable().optional(),
  cumulativeDelivered: z.number().min(0).nullable().optional(),
  actualWeights: z.record(z.number()).nullable().optional(),
  targetWeights: z.record(z.number()).nullable().optional(),
  waterTotal: z.number().nullable().optional(),
  waterWithheld: z.number().nullable().optional(),
  maxWaterAllowedAtSite: z.number().nullable().optional(),
  waterAddedAtSite: z.number().nullable().optional(),

  // Timestamps
  assignedTime: z.coerce.date().nullable().optional(),
  batchStartTime: z.coerce.date().nullable().optional(),
  batchEndTime: z.coerce.date().nullable().optional(),
  waterAddedTime: z.coerce.date().nullable().optional(),
  departPlantTime: z.coerce.date().nullable().optional(),
  arriveAtSiteTime: z.coerce.date().nullable().optional(),
  startPourTime: z.coerce.date().nullable().optional(),
  endPourTime: z.coerce.date().nullable().optional(),
  departSiteTime: z.coerce.date().nullable().optional(),
  returnPlantTime: z.coerce.date().nullable().optional(),

  // QC
  slump: z.number().nullable().optional(),
  airContent: z.number().nullable().optional(),
  concreteTemperature: z.number().nullable().optional(),
  ambientTemperature: z.number().nullable().optional(),
  unitWeight: z.number().nullable().optional(),
  dischargeTimeExceeded: z.boolean().optional(),

  // Asphalt
  grossWeightLbs: z.number().nullable().optional(),
  tareWeightLbs: z.number().nullable().optional(),
  netWeightLbs: z.number().nullable().optional(),
  hmaTemperatureF: z.number().nullable().optional(),
  acContentPct: z.number().nullable().optional(),

  // Return tracking
  returnReason: returnReasonSchema.nullable().optional(),
  returnNotes: z.string().max(2000).nullable().optional(),
  returnDisposition: returnDispositionSchema.nullable().optional(),

  // Outcome (V1 exception state)
  outcomeType: ticketOutcomeTypeSchema.nullable().optional(),
  responsibility: ticketResponsibilitySchema.nullable().optional(),
  outcomeAt: z.coerce.date().nullable().optional(),
  outcomeReason: z.string().nullable().optional(),
  outcomeNotes: z.string().max(2000).nullable().optional(),
  outcomeBy: z.string().nullable().optional(),

  // Void (billing clerk action — not set by dispatcher)
  voidedAt: z.coerce.date().nullable().optional(),
  voidedBy: z.string().nullable().optional(),
  voidReason: z.string().max(2000).nullable().optional(),

  // POD
  customerSignature: z.string().nullable().optional(),
  signedByName: z.string().max(200).nullable().optional(),
  signedAt: z.coerce.date().nullable().optional(),

  // Wait & fees
  waitTimeMin: z.number().nullable().optional(),
  isShortLoad: z.boolean().optional(),
  isOvertime: z.boolean().optional(),
  shortLoadFee: z.number().nullable().optional(),
  waitTimeFee: z.number().nullable().optional(),
  overtimeSurcharge: z.number().nullable().optional(),
});

export const ticketExtraCreateSchema = z.object({
  ticketId: z.string().min(1),
  extraId: z.string().min(1),
  quantity: z.number().min(0).default(1),
  unitPrice: z.number().min(0),
  amount: z.number().min(0),
  waived: z.boolean().default(false),
  waivedBy: z.string().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const ticketAdditiveCreateSchema = z.object({
  ticketId: z.string().min(1),
  additiveId: z.string().min(1),
  dosage: z.number().min(0),
  dosageUom: z.string().min(1).max(20),
  notes: z.string().max(2000).nullable().optional(),
});

/**
 * Allowed ticket status transitions — purely physical flow, no cancel.
 * Cancellation is an outcome, not a status transition.
 */
export const TICKET_TRANSITIONS: Record<string, readonly string[]> = {
  scheduled:  ["assigned"],
  assigned:   ["batching", "scheduled"],
  batching:   ["loaded"],
  loaded:     ["in_transit"],
  in_transit: ["at_site", "returning"],
  at_site:    ["pouring", "returning"],
  pouring:    ["washing", "returning", "completed"],
  washing:    ["returning"],
  returning:  ["at_plant", "completed"],
  at_plant:   ["completed"],
  completed:  [],
};

/** Human-readable labels for ticket statuses. */
export const TICKET_STATUS_LABELS: Record<string, string> = {
  scheduled:  "Scheduled",
  assigned:   "Assigned",
  batching:   "Batching",
  loaded:     "Loaded",
  in_transit: "In Transit",
  at_site:    "At Site",
  pouring:    "Pouring",
  washing:    "Washing",
  returning:  "Returning",
  at_plant:   "At Plant",
  completed:  "Completed",
};

/** Human-readable labels for V1 outcome types. */
export const TICKET_OUTCOME_TYPE_LABELS: Record<string, string> = {
  cancelled: "Cancelled",
  returned: "Returned",
  rejected: "Rejected",
};

/** Human-readable labels for V1 commercial responsibility. */
export const TICKET_RESPONSIBILITY_LABELS: Record<string, string> = {
  none: "None",
  producer: "Producer",
  customer: "Customer",
  disputed: "Disputed",
};

export const ticketTransitionSchema = z.object({
  ticketId: z.string(),
  toStatus: ticketStatusSchema,
  driverId: z.string().optional(),
});

export type TicketCreateInput = z.input<typeof ticketCreateSchema>;
export type TicketUpdateInput = z.infer<typeof ticketUpdateSchema>;
export type TicketTransitionInput = z.infer<typeof ticketTransitionSchema>;
export type TicketExtraCreateInput = z.infer<typeof ticketExtraCreateSchema>;
export type TicketAdditiveCreateInput = z.infer<typeof ticketAdditiveCreateSchema>;
export type TicketLineCreateInput = z.input<typeof ticketLineCreateSchema>;
export type TicketLineUpdateInput = z.infer<typeof ticketLineUpdateSchema>;
