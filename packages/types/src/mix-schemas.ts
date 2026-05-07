import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

/* ------------------------------------------------------------------ */
/*  Specs schemas (discriminated by business line)                     */
/* ------------------------------------------------------------------ */

export const concreteMixSpecsSchema = z.object({
  psiRating: z.number().int().min(1000).max(20000),
  slumpIn: z.number().min(0).max(12),
  maxAggSizeIn: z.number().min(0),
  airEntrained: z.boolean(),
  cementType: z.string().max(20).nullable().optional(),
  maxDrumTimeMin: z.number().int().min(0).max(300),
});

export const asphaltMixSpecsSchema = z.object({
  binderGrade: z.string().min(1).max(30),
  binderContentPct: z.number().min(0).max(100),
  targetAirVoidPct: z.number().min(0).max(100),
  vmaPct: z.number().min(0).max(100),
  aggGradation: z.string().min(1).max(50),
  minPlacementTempF: z.number().min(0).max(500),
});

/* ------------------------------------------------------------------ */
/*  Mix schemas                                                        */
/* ------------------------------------------------------------------ */

export const mixStatusSchema = z.enum(["active", "inactive", "discontinued"]);
export const specTypeSchema = z.enum(["performance", "dot", "proprietary"]);
export const mixBusinessLineSchema = z.enum(["ready_mix", "asphalt"]);
export const mixUnitOfMeasureSchema = z.enum(["yd", "ton"]);

const mixCreateBaseSchema = z.object({
  externalId: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  businessLine: mixBusinessLineSchema.default("ready_mix"),
  status: mixStatusSchema.default("active"),
  specs: z.union([concreteMixSpecsSchema, asphaltMixSpecsSchema]),
  specType: specTypeSchema.default("performance"),
  dotSpec: z.string().max(100).nullable().optional(),
  category: z.string().max(100).nullable().optional(),
  tags: z.array(z.string()).default([]),
  specialInstructions: z.string().max(2000).nullable().optional(),
  listPricePerUnit: z.number().min(0).nullable().optional(),
  unitOfMeasure: mixUnitOfMeasureSchema.default("yd"),
  sortOrder: z.number().int().min(0).default(0),
});

function hasConcreteSpecs(specs: unknown): specs is z.infer<typeof concreteMixSpecsSchema> {
  return typeof specs === "object" && specs !== null && "psiRating" in specs;
}

function hasAsphaltSpecs(specs: unknown): specs is z.infer<typeof asphaltMixSpecsSchema> {
  return typeof specs === "object" && specs !== null && "binderGrade" in specs;
}

function validateMixContract(
  data: {
    businessLine?: z.infer<typeof mixBusinessLineSchema>;
    unitOfMeasure?: z.infer<typeof mixUnitOfMeasureSchema>;
    specs?: z.infer<typeof concreteMixSpecsSchema> | z.infer<typeof asphaltMixSpecsSchema>;
  },
  ctx: z.RefinementCtx,
) {
  if (data.businessLine === "ready_mix") {
    if (data.unitOfMeasure !== undefined && data.unitOfMeasure !== "yd") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unitOfMeasure"],
        message: "Ready-mix designs must use yd as the unit of measure.",
      });
    }
    if (data.specs !== undefined && !hasConcreteSpecs(data.specs)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["specs"],
        message: "Ready-mix designs require concrete specs.",
      });
    }
  }

  if (data.businessLine === "asphalt") {
    if (data.unitOfMeasure !== undefined && data.unitOfMeasure !== "ton") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unitOfMeasure"],
        message: "Asphalt designs must use ton as the unit of measure.",
      });
    }
    if (data.specs !== undefined && !hasAsphaltSpecs(data.specs)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["specs"],
        message: "Asphalt designs require asphalt specs.",
      });
    }
  }
}

export const mixCreateSchema = mixCreateBaseSchema.superRefine(validateMixContract);

export const mixUpdateSchema = mixCreateBaseSchema.partial().superRefine(validateMixContract);

export type MixCreateInput = z.infer<typeof mixCreateSchema>;
export type MixUpdateInput = z.infer<typeof mixUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  PlantMix schemas                                                   */
/* ------------------------------------------------------------------ */

export const plantMixCreateSchema = z.object({
  plantId: z.string().min(1),
  mixId: z.string().min(1),
  plantMixCode: z.string().min(1).max(50),
  materialCostPerUnit: z.number().min(0).nullable().optional(),
  plantPricePerUnit: z.number().min(0).nullable().optional(),
  available: z.boolean().default(true),
  seasonal: z.boolean().default(false),
  seasonStart: z.string().regex(/^\d{2}-\d{2}$/).nullable().optional(),
  seasonEnd: z.string().regex(/^\d{2}-\d{2}$/).nullable().optional(),
  dotApproved: z.boolean().default(false),
  dotJmfNumber: z.string().max(100).nullable().optional(),
  dotApprovalExpiry: z.coerce.date().nullable().optional(),
});

export const plantMixUpdateSchema = plantMixCreateSchema
  .omit({ plantId: true, mixId: true })
  .partial()
  .strict();

export type PlantMixCreateInput = z.infer<typeof plantMixCreateSchema>;
export type PlantMixUpdateInput = z.infer<typeof plantMixUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  PlantMixMaterial schemas                                           */
/* ------------------------------------------------------------------ */

export const plantMixMaterialSchema = z.object({
  plantMaterialId: z.string().min(1),
  quantityPerUnit: z.number().min(0),
  quantityUom: z.string().min(1).max(20),
  sortOrder: z.number().int().min(0).default(0),
  notes: z.string().max(500).nullable().optional(),
});

export type PlantMixMaterialInput = z.infer<typeof plantMixMaterialSchema>;

/* ------------------------------------------------------------------ */
/*  Mix catalog query schema (server-side pagination)                  */
/* ------------------------------------------------------------------ */

export const mixCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  businessLines: optionalCatalogFilterArray(mixBusinessLineSchema),
  statuses: optionalCatalogFilterArray(mixStatusSchema),
});

export type MixCatalogQueryInput = z.infer<typeof mixCatalogQuerySchema>;
