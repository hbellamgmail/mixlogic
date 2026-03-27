import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const materialTypeSchema = z.enum([
  "cement",
  "coarse_aggregate",
  "fine_aggregate",
  "water",
  "admixture",
  "scm",
  "fiber",
  "pigment",
]);

export const materialStatusSchema = z.enum(["active", "inactive"]);

/* ------------------------------------------------------------------ */
/*  Type-specific properties schemas                                   */
/* ------------------------------------------------------------------ */

export const aggregatePropertiesSchema = z.object({
  astmSizeNumber: z.string().max(20).optional(),
  finenesModulus: z.number().min(0).max(10).optional(),
});

export const admixturePropertiesSchema = z.object({
  astmType: z.string().max(20).optional(),
  dosageMin: z.number().min(0).optional(),
  dosageMax: z.number().min(0).optional(),
  density: z.number().min(0).optional(),
  shelfLifeDays: z.number().int().min(0).optional(),
  freezePointF: z.number().optional(),
});

export const cementitiousPropertiesSchema = z.object({
  specificGravity: z.number().min(0).optional(),
  astmSpec: z.string().max(20).optional(),
});

export const materialPropertiesSchema = z.union([
  aggregatePropertiesSchema,
  admixturePropertiesSchema,
  cementitiousPropertiesSchema,
  z.record(z.unknown()),
]).nullable().optional();

/* ------------------------------------------------------------------ */
/*  Material create / update schemas                                   */
/* ------------------------------------------------------------------ */

export const materialCreateSchema = z.object({
  externalId: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  materialType: materialTypeSchema,
  subType: z.string().max(100).nullable().optional(),
  batchUom: z.string().min(1).max(20),
  inventoryUom: z.string().min(1).max(20),
  dosageUom: z.string().min(1).max(20),
  purchaseUom: z.string().min(1).max(20),
  properties: materialPropertiesSchema,
  status: materialStatusSchema.default("active"),
  sortOrder: z.number().int().min(0).default(0),
});

export const materialUpdateSchema = materialCreateSchema.partial();

export type MaterialCreateInput = z.infer<typeof materialCreateSchema>;
export type MaterialUpdateInput = z.infer<typeof materialUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  PlantMaterial schemas                                              */
/* ------------------------------------------------------------------ */

export const plantMaterialCreateSchema = z.object({
  plantId: z.string().min(1),
  materialId: z.string().min(1),
  supplier: z.string().max(255).nullable().optional(),
  source: z.string().max(255).nullable().optional(),
  costPerUnit: z.number().min(0),
  storageLocation: z.string().max(100).nullable().optional(),
  capacity: z.number().min(0).nullable().optional(),
  currentLevel: z.number().min(0).nullable().optional(),
  reorderPoint: z.number().min(0).nullable().optional(),
  specificGravity: z.number().min(0).nullable().optional(),
  absorptionPct: z.number().min(0).max(100).nullable().optional(),
  currentMoisturePct: z.number().min(0).max(100).nullable().optional(),
});

export const plantMaterialUpdateSchema = plantMaterialCreateSchema.partial();

export type PlantMaterialCreateInput = z.infer<typeof plantMaterialCreateSchema>;
export type PlantMaterialUpdateInput = z.infer<typeof plantMaterialUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  Material catalog query schema (server-side pagination)             */
/* ------------------------------------------------------------------ */

export const materialCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  materialTypes: optionalCatalogFilterArray(materialTypeSchema),
  statuses: optionalCatalogFilterArray(materialStatusSchema),
});

export type MaterialCatalogQueryInput = z.infer<typeof materialCatalogQuerySchema>;
