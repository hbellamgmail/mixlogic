import { z } from "zod";
import { optionalCatalogSearchSchema, optionalCatalogFilterArray } from "./price-schemas";

export const customerStatusSchema = z.enum(["active", "inactive", "hold", "prospect"]);

export const customerTypeSchema = z.enum([
  "general_contractor", "subcontractor", "homeowner",
  "government", "developer", "commercial_other",
]);

export const creditStatusSchema = z.enum(["approved", "cod_only", "hold", "pending"]);

export const paymentTermsSchema = z.enum([
  "cod", "net_7", "net_10", "net_15", "net_30", "net_45", "net_60",
]);

export const priorityTierSchema = z.enum(["strategic", "key", "standard", "small"]);

const addressSchema = z.object({
  street: z.string().min(1).max(255),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  zip: z.string().min(1).max(20),
  country: z.string().min(1).max(100),
});

export const customerCreateSchema = z.object({
  // Identity (required)
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(50).optional(),

  // Classification
  status: customerStatusSchema.default("active"),
  customerType: customerTypeSchema,
  dba: z.string().max(255).nullable().optional(),
  parentCustomerId: z.string().nullable().optional(),

  // Credit & Billing
  creditStatus: creditStatusSchema.default("cod_only"),
  creditLimit: z.number().min(0).default(0),
  creditUsed: z.number().min(0).default(0),
  paymentTerms: paymentTermsSchema.default("cod"),
  overdueAmount: z.number().min(0).default(0),
  taxExempt: z.boolean().default(false),
  taxExemptCertNo: z.string().max(100).nullable().optional(),
  taxExemptExpiry: z.coerce.date().nullable().optional(),
  poRequired: z.boolean().default(false),

  // Contact & Address
  billingAddress: addressSchema.nullable().optional(),
  mailingAddress: addressSchema.nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  email: z.string().email().max(255).nullable().optional(),
  website: z.string().max(255).nullable().optional(),

  // Operational
  priorityTier: priorityTierSchema.default("standard"),
  defaultPlantId: z.string().nullable().optional(),
  salesRepId: z.string().nullable().optional(),

  // Metrics (typically set by system, but importable)
  ytdVolumeYd: z.number().min(0).default(0),
  lifetimeVolumeYd: z.number().min(0).default(0),
  avgMarginPct: z.number().min(-100).max(100).nullable().optional(),
  avgSiteWaitMin: z.number().min(0).nullable().optional(),

  // Notes & Metadata
  notes: z.string().max(5000).nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

export const customerUpdateSchema = customerCreateSchema.partial();

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;

export const customerCatalogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
  search: optionalCatalogSearchSchema,
  statuses: optionalCatalogFilterArray(customerStatusSchema),
  creditStatuses: optionalCatalogFilterArray(creditStatusSchema),
});
export type CustomerCatalogQueryInput = z.infer<typeof customerCatalogQuerySchema>;
