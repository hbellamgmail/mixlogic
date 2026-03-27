import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const additiveCreateSchema = z.object({
  externalId: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  status: z.enum(["active", "inactive"]).default("active"),
  defaultMaterialId: z.string().nullable().optional(),
  defaultDosage: z.string().max(100).nullable().optional(),
  unitOfMeasure: z.string().min(1).max(20),
  pricePerUnit: z.number().min(0),
  compatibleMixIds: z.array(z.string()).nullable().optional(),
  affectsDrumTime: z.boolean().default(false),
  drumTimeAdjustMin: z.number().int().nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const additiveUpdateSchema = additiveCreateSchema.partial();

export type AdditiveCreateInput = z.infer<typeof additiveCreateSchema>;
export type AdditiveUpdateInput = z.infer<typeof additiveUpdateSchema>;

/* ------------------------------------------------------------------ */
/*  Additive catalog query schema (server-side pagination)             */
/* ------------------------------------------------------------------ */

const additiveStatusSchema = z.enum(["active", "inactive"]);

export const additiveCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  statuses: optionalCatalogFilterArray(additiveStatusSchema),
});

export type AdditiveCatalogQueryInput = z.infer<typeof additiveCatalogQuerySchema>;
