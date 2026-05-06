import { z } from "zod";

export const orderStatusSchema = z.enum([
  "draft", "scheduled", "in_progress",
  "completed", "invoiced", "cancelled",
]);

export const orderTypeSchema = z.enum(["standard", "will_call"]);
export const orderPrioritySchema = z.enum(["normal", "rush", "hot_load"]);
export const quantityUnitSchema = z.enum(["yd", "tons"]);

export const orderLineTypeSchema = z.enum(["primary", "extra", "additive"]);
export const orderLineStatusSchema = z.enum(["active", "fulfilled", "cancelled"]);

// Client-facing input. The CLIENT does NOT pass projectLineId; the server
// resolves or lazy-creates one from (lineType, productId, order's projectId).
// unitPriceOverride is optional — if set, server creates a project_line at
// that explicit price (stamped 'override' on source_price_scope).
export const orderLineCreateSchema = z.object({
  lineType: orderLineTypeSchema,
  productId: z.string().min(1),
  orderQty: z.number().min(0).nullable().optional(),
  unit: z.string().min(1).max(20),
  unitPriceOverride: z.number().min(0).optional(),
  parentLineRef: z.number().int().min(0).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const orderLineUpdateSchema = z.object({
  orderQty: z.number().min(0).nullable().optional(),
  unit: z.string().min(1).max(20).optional(),
  status: orderLineStatusSchema.optional(),
  notes: z.string().max(2000).nullable().optional(),
  reason: z.string().min(1).max(1000),
  // unit_price deliberately absent — frozen. Repricing = cancel + re-add.
});

export type OrderLineCreateInput = z.infer<typeof orderLineCreateSchema>;
export type OrderLineUpdateInput = z.infer<typeof orderLineUpdateSchema>;

const pourTypeSchema = z.enum([
  "flatwork", "structural", "foundation", "walls",
  "paving", "grout", "other",
]);

const placementMethodSchema = z.enum([
  "direct", "boom_pump", "line_pump", "conveyor", "bucket", "other",
]);

export const orderCreateSchema = z.object({
  // Identity (required)
  externalId: z.string().min(1).max(100).optional(),
  businessLine: z.enum(["ready_mix", "asphalt"]).default("ready_mix"),
  orderType: orderTypeSchema.default("standard"),
  status: orderStatusSchema.default("draft"),

  // Customer, Project & Plant
  customerId: z.string().min(1),
  // projectId is optional. When omitted, the server lazily resolves (or
  // creates) the customer's "Spot Sales" default project.
  projectId: z.string().min(1).optional(),
  plantId: z.string().min(1),

  // Order lines — replaces legacy mixId + additiveIds. Must include at
  // least one line of lineType='primary'. Server snapshots unit_price from
  // the parent project_line at write time.
  lines: z.array(orderLineCreateSchema).min(1, "An order needs at least one line."),

  // Quantity
  quantityOrdered: z.number().min(0),
  quantityDelivered: z.number().min(0).default(0),
  quantityUnit: quantityUnitSchema.default("yd"),
  loadSize: z.number().min(0).nullable().optional(),
  loadSpacingMin: z.number().int().min(1).max(240).nullable().optional(),

  // Pour (overrides Project defaults)
  pourType: pourTypeSchema.nullable().optional(),
  placementMethod: placementMethodSchema.nullable().optional(),

  // Scheduling
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  requestedTime: z.coerce.date(),
  priority: orderPrioritySchema.default("normal"),

  // Site Contact
  siteContactName: z.string().max(200).nullable().optional(),
  siteContactPhone: z.string().max(30).nullable().optional(),

  // Commercial
  poNumber: z.string().max(100).nullable().optional(),
  quoteId: z.string().nullable().optional(),
  specialInstructions: z.string().max(5000).nullable().optional(),

  // People
  salesRepId: z.string().nullable().optional(),
  createdByUserId: z.string().nullable().optional(),

  // AI-native
  createdBy: z.enum(["manual", "copilot_suggested", "copilot_modified", "copilot_auto", "imported"]).default("manual"),
  copilotReasoning: z.string().nullable().optional(),
  copilotConfidence: z.number().min(0).max(1).nullable().optional(),

  // Notes & Metadata
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

export const orderHeaderUpdateSchema = orderCreateSchema.omit({ lines: true }).partial();

export const orderUpdateSchema = orderHeaderUpdateSchema.extend({
  // Lifecycle fields settable by cancel/hold/resume mutations
  cancelledAt: z.coerce.date().nullable().optional(),
  cancelReason: z.string().max(2000).nullable().optional(),
  holdReason: z.string().max(2000).nullable().optional(),
  releasedAt: z.coerce.date().nullable().optional(),
  heldAt: z.coerce.date().nullable().optional(),
}).strict();

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
