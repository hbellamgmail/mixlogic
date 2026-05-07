import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const projectStatusSchema = z.enum(["active", "completed", "on_hold", "cancelled"]);

export const projectLineTypeSchema = z.enum(["mix", "extra", "additive"]);
export const projectLineStatusSchema = z.enum(["active", "fulfilled", "cancelled"]);
export const priceSourceScopeSchema = z.enum(["base", "area", "plant", "customer", "override"]);

export const projectLineCreateSchema = z.object({
  lineType: projectLineTypeSchema,
  productId: z.string().min(1),
  committedQty: z.number().min(0).nullable().optional(),
  committedUnit: z.string().min(1).max(20),
  committedUnitPrice: z.number().min(0),
  sourcePriceScope: priceSourceScopeSchema.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type ProjectLineCreateInput = z.infer<typeof projectLineCreateSchema>;

/** Edits to an existing line. `reason` required for audit. */
export const projectLineUpdateSchema = z.object({
  committedQty: z.number().min(0).nullable().optional(),
  committedUnit: z.string().min(1).max(20).optional(),
  committedUnitPrice: z.number().min(0).optional(),
  status: projectLineStatusSchema.optional(),
  notes: z.string().max(2000).nullable().optional(),
  reason: z.string().min(1).max(1000),
});
export type ProjectLineUpdateInput = z.infer<typeof projectLineUpdateSchema>;

export const pourTypeSchema = z.enum([
  "flatwork", "structural", "foundation", "walls",
  "paving", "grout", "other",
]);

export const placementMethodSchema = z.enum([
  "direct", "boom_pump", "line_pump", "conveyor", "bucket", "other",
]);

export const segmentSchema = z.enum([
  "residential", "commercial", "infrastructure", "industrial", "institutional",
]);

export const maxTruckSizeSchema = z.enum(["standard", "short", "mini"]);

const addressSchema = z.object({
  street: z.string().min(1).max(255),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  zip: z.string().min(1).max(20),
  country: z.string().min(1).max(100),
});

export const projectCreateSchema = z.object({
  // Identity (required)
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100).optional(),
  customerId: z.string().min(1),
  code: z.string().min(1).max(50).optional(),
  status: projectStatusSchema.default("active"),

  // Location (required address)
  siteAddress: addressSchema,
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  county: z.string().max(100).nullable().optional(),
  accessNotes: z.string().max(2000).nullable().optional(),
  maxTruckSize: maxTruckSizeSchema.nullable().optional(),

  // Pour Info
  pourType: pourTypeSchema.nullable().optional(),
  placementMethod: placementMethodSchema.nullable().optional(),
  segment: segmentSchema.nullable().optional(),
  defaultMixId: z.string().nullable().optional(),
  estimatedVolumeYd: z.number().min(0).nullable().optional(),
  deliveredVolumeYd: z.number().min(0).default(0),

  // Scheduling
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  estimatedEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  preferredDeliveryWindow: z.string().max(50).nullable().optional(),
  loadSpacingMin: z.number().int().min(1).max(120).nullable().optional(),

  // Commercial
  poNumber: z.string().max(100).nullable().optional(),
  contractId: z.string().nullable().optional(),

  // Compliance
  isDotJob: z.boolean().default(false),
  isPrevailingWage: z.boolean().default(false),

  // Operations
  defaultPlantId: z.string().nullable().optional(),
  travelTimeMin: z.number().int().min(0).nullable().optional(),
  siteContactName: z.string().max(200).nullable().optional(),
  siteContactPhone: z.string().max(30).nullable().optional(),
  salesRepId: z.string().nullable().optional(),

  // Notes & Metadata
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),

  // Committed Products (Phase 2): committed bid lines, written atomically with the project
  lines: projectLineCreateSchema.array().default([]),
});

export const projectUpdateSchema = projectCreateSchema.partial().omit({ lines: true });

export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;
export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>;

export const projectCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  statuses: optionalCatalogFilterArray(projectStatusSchema),
  segments: optionalCatalogFilterArray(segmentSchema),
});
export type ProjectCatalogQueryInput = z.infer<typeof projectCatalogQuerySchema>;
