import { z } from "zod";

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

export const materialCreateSchema = z.object({
  externalId: z.string().min(1).max(100),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  materialType: materialTypeSchema,
  unitOfMeasure: z.string().min(1).max(20),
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
});

export const plantMaterialUpdateSchema = plantMaterialCreateSchema.partial();

export type PlantMaterialCreateInput = z.infer<typeof plantMaterialCreateSchema>;
export type PlantMaterialUpdateInput = z.infer<typeof plantMaterialUpdateSchema>;
