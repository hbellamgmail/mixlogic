import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Helpers — coerce empty strings to null for nullable fields         */
/* ------------------------------------------------------------------ */

const emptyStringToNull = z.literal("").transform(() => null);

/** Nullable URL: empty string → null, otherwise validate as URL. */
function nullableUrl() {
  return z.union([emptyStringToNull, z.string().url()]).nullable().optional();
}

/** Nullable email: empty string → null, otherwise validate as email. */
function nullableEmail() {
  return z.union([emptyStringToNull, z.string().email()]).nullable().optional();
}

/** Nullable string with max length: empty string → null. */
function nullableStr(max: number) {
  return z.union([emptyStringToNull, z.string().max(max)]).nullable().optional();
}

/** Nullable hex color: empty string → null, otherwise validate regex. */
function nullableHexColor() {
  return z.union([emptyStringToNull, z.string().regex(/^#[0-9a-fA-F]{6}$/)]).nullable().optional();
}

/* ------------------------------------------------------------------ */
/*  Shared sub-schemas                                                 */
/* ------------------------------------------------------------------ */

export const addressSchema = z.object({
  street: z.string().min(1).max(255),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  zip: z.string().min(1).max(20),
  country: z.string().length(2), // ISO 3166-1 alpha-2
});

export const featureFlagsSchema = z.object({
  qcModule: z.boolean(),
  gpsTracking: z.boolean(),
  creditCheck: z.boolean(),
  driverHos: z.boolean(),
  asphaltModule: z.boolean(),
  pumpScheduling: z.boolean(),
  customerPortal: z.boolean(),
  advancedAnalytics: z.boolean(),
});

export const operationalDefaultsSchema = z.object({
  defaultDrumTimeLimitMin: z.number().int().min(30).max(180),
  shortLoadThresholdYd: z.number().min(0).max(12),
  overtimeStartHour: z.number().int().min(0).max(23),
  saturdayRateMultiplier: z.number().min(1).max(5),
  defaultPourWindowMin: z.number().int().min(15).max(480),
  minLoadSizeYd: z.number().min(0).max(12),
  maxLoadsPerTruck: z.number().int().min(1).max(30),
  washoutTimeSec: z.number().int().min(0).max(1800),
});

/* ------------------------------------------------------------------ */
/*  Enum schemas                                                       */
/* ------------------------------------------------------------------ */

export const companyTypeSchema = z.enum(["producer", "contractor", "supplier", "broker"]);

export const businessLineSchema = z.enum([
  "ready_mix",
  "asphalt",
  "aggregates",
  "precast",
  "block",
  "sand_gravel",
]);

export const unitSystemSchema = z.enum(["imperial", "metric"]);

export const dispatchModeSchema = z.enum(["manual", "copilot_suggest", "copilot_auto"]);

export const billingProviderSchema = z.enum(["stripe", "manual", "enterprise"]);

export const planTierSchema = z.enum(["trial", "starter", "professional", "enterprise"]);

export const tenantStatusSchema = z.enum([
  "pending_setup",
  "trialing",
  "active",
  "past_due",
  "suspended",
  "churned",
  "archived",
]);

/* ------------------------------------------------------------------ */
/*  Tenant update schema (partial patch)                               */
/* ------------------------------------------------------------------ */

export const tenantUpdateSchema = z.object({
  // A. Identity
  name: z.string().min(1).max(255).optional(),
  legalName: nullableStr(255),
  logoUrl: nullableUrl(),
  brandColor: nullableHexColor(),

  // B. Business Profile — General
  companyType: companyTypeSchema.optional(),
  businessLines: z.array(businessLineSchema).min(1).optional(),
  primaryEmail: z.string().email().optional(),
  billingEmail: nullableEmail(),
  phone: nullableStr(30),
  website: nullableUrl(),
  address: addressSchema.nullable().optional(),

  // C. Business Profile — Industry
  dotNumber: nullableStr(20),
  mcNumber: nullableStr(20),
  taxId: nullableStr(50),
  naicsCode: nullableStr(6),
  nrmcaMemberId: nullableStr(50),

  // D. Operational Scale
  serviceRadiusMiles: z.number().int().min(1).max(200).nullable().optional(),
  operatesOwnFleet: z.boolean().optional(),
  hasCentralDispatch: z.boolean().optional(),

  // F. Configuration & Preferences
  timezone: z.string().min(1).optional(),
  locale: z.string().min(2).max(10).optional(),
  unitSystem: unitSystemSchema.optional(),
  currency: z.string().length(3).optional(),
  fiscalYearStartMonth: z.number().int().min(1).max(12).optional(),
  dispatchMode: dispatchModeSchema.optional(),
  copilotConfidenceThreshold: z.number().min(0).max(1).optional(),

  // G. Security & Compliance
  ssoEnabled: z.boolean().optional(),
  mfaRequired: z.boolean().optional(),
  dataRetentionDays: z.number().int().min(180).max(3650).optional(),
  dataResidencyRegion: z.string().nullable().optional(),
});

export type TenantUpdateInput = z.infer<typeof tenantUpdateSchema>;
export type FeatureFlagsInput = z.infer<typeof featureFlagsSchema>;
export type OperationalDefaultsInput = z.infer<typeof operationalDefaultsSchema>;
