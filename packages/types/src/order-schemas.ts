import { z } from "zod";

export const orderStatusSchema = z.enum([
  "draft", "scheduled", "in_progress",
  "completed", "invoiced", "cancelled",
]);

export const orderTypeSchema = z.enum(["standard", "will_call"]);
export const orderPrioritySchema = z.enum(["normal", "rush", "hot_load"]);
export const quantityUnitSchema = z.enum(["yd", "tons"]);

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
  projectId: z.string().min(1),
  plantId: z.string().min(1),
  mixId: z.string().min(1),
  additiveIds: z.array(z.string()).default([]),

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

export const orderUpdateSchema = orderCreateSchema.partial().extend({
  // Lifecycle fields settable by cancel/hold/resume mutations
  cancelledAt: z.coerce.date().nullable().optional(),
  cancelReason: z.string().max(2000).nullable().optional(),
  holdReason: z.string().max(2000).nullable().optional(),
  releasedAt: z.coerce.date().nullable().optional(),
  heldAt: z.coerce.date().nullable().optional(),
});

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
