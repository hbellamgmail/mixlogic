import { z } from "zod";

export const priceProductTypeSchema = z.enum(["mix", "additive", "extra"]);
export const priceScopeSchema = z.enum(["base", "area", "plant", "customer", "project"]);
export const priceStatusSchema = z.enum(["draft", "active"]);
export const priceActivationBlockedReasonSchema = z.enum([
  "multiple_active_overlaps",
  "legacy_tiered_rows",
  "backdated_replacement",
]);

export const optionalCatalogSearchSchema = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((value) => (value ? value : undefined));

export const optionalCatalogFilterArray = <T extends z.ZodTypeAny>(schema: T) =>
  z
    .array(schema)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const priceCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  productTypes: optionalCatalogFilterArray(priceProductTypeSchema),
  scopes: optionalCatalogFilterArray(priceScopeSchema),
  statuses: optionalCatalogFilterArray(priceStatusSchema),
});

const priceCreateBaseSchema = z.object({
  productType: priceProductTypeSchema,
  productId: z.string().min(1),
  scope: priceScopeSchema,
  scopeId: z.string().min(1).nullable().optional(),
  pricePerUnit: z.number().min(0).nullable().optional(),
  calcRate: z.number().min(0).nullable().optional(),
  calcMethod: z
    .enum(["flat", "per_yd", "per_yd_under", "per_minute", "per_mile", "multiplier", "percentage"])
    .nullable()
    .optional(),
  calcThreshold: z.number().min(0).nullable().optional(),
  waived: z.boolean().default(false),
  effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().nullable().optional(),
  status: priceStatusSchema.default("draft"),
  notes: z.string().max(2000).nullable().optional(),
});

function withPriceCreateRefinements<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return schema
    .refine((d) => (d.scope === "base" ? !d.scopeId : !!d.scopeId), {
      message: "scopeId must be null for base scope and non-null otherwise",
    })
    .refine((d) => d.productType === "extra" || d.pricePerUnit != null, {
      message: "pricePerUnit is required for mix and additive products",
    })
    .refine((d) => d.productType !== "extra" || d.calcRate != null || d.waived, {
      message: "calcRate is required for extras unless waived",
    })
    .refine((d) => !d.effectiveTo || !d.effectiveFrom || d.effectiveTo >= d.effectiveFrom, {
      message: "effectiveTo must be on or after effectiveFrom",
    });
}

export const priceCreateSchema = withPriceCreateRefinements(
  priceCreateBaseSchema.extend({
    replaceExistingActive: z.boolean().optional(),
  }),
);

export const priceActivationPreviewInputSchema = withPriceCreateRefinements(
  priceCreateBaseSchema.extend({
    priceId: z.string().min(1).optional(),
  }),
);

export const priceUpdateSchema = z.object({
  pricePerUnit: z.number().min(0).nullable().optional(),
  calcRate: z.number().min(0).nullable().optional(),
  calcMethod: z
    .enum(["flat", "per_yd", "per_yd_under", "per_minute", "per_mile", "multiplier", "percentage"])
    .nullable()
    .optional(),
  calcThreshold: z.number().min(0).nullable().optional(),
  waived: z.boolean().optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().nullable().optional(),
  status: priceStatusSchema.optional(),
  notes: z.string().max(2000).nullable().optional(),
  replaceExistingActive: z.boolean().optional(),
});

/** Input for waterfall price resolution */
export const priceResolveInputSchema = z.object({
  productType: priceProductTypeSchema,
  productId: z.string().min(1),
  /** Scope candidates. Server normalizes to project > customer > plant > area > base and appends base if omitted. */
  scopeChain: z
    .array(
      z.object({
        scope: priceScopeSchema,
        scopeId: z.string().nullable(),
      }),
    )
    .min(1)
    .refine((entries) => entries.every((entry) => (entry.scope === "base" ? entry.scopeId == null : entry.scopeId != null)), {
      message: "base scope requires null scopeId; non-base scopes require scopeId",
    }),
  orderDate: z.coerce.date(),
});

export const priceBulkCreateSchema = z.object({
  prices: z.array(priceCreateSchema).min(1).max(500),
});

export type PriceCreateInput = z.infer<typeof priceCreateSchema>;
export type PriceUpdateInput = z.infer<typeof priceUpdateSchema>;
export type PriceResolveInput = z.infer<typeof priceResolveInputSchema>;
export type PriceBulkCreateInput = z.infer<typeof priceBulkCreateSchema>;
export type PriceCatalogQueryInput = z.infer<typeof priceCatalogQuerySchema>;
export type PriceActivationPreviewInput = z.infer<typeof priceActivationPreviewInputSchema>;
export type PriceActivationBlockedReason = z.infer<typeof priceActivationBlockedReasonSchema>;
