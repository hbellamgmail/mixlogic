import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Helpers — coerce empty strings to null for nullable fields         */
/* ------------------------------------------------------------------ */

function trimIfString(value: unknown) {
  return typeof value === "string" ? value.trim() : value;
}

/** Nullable URL: empty string → null, otherwise validate as URL. */
function nullableUrl() {
  return z.preprocess((value) => {
    const trimmed = trimIfString(value);
    return trimmed === "" ? null : trimmed;
  }, z.string().url().nullable().optional());
}

/** Nullable email: empty string → null, otherwise validate as email. */
function nullableEmail() {
  return z.preprocess((value) => {
    const trimmed = trimIfString(value);
    return trimmed === "" ? null : trimmed;
  }, z.string().email().nullable().optional());
}

/** Nullable string with max length: empty string → null. */
function nullableStr(max: number) {
  return z.preprocess((value) => {
    const trimmed = trimIfString(value);
    return trimmed === "" ? null : trimmed;
  }, z.string().max(max).nullable().optional());
}

/** Nullable hex color: empty string → null, otherwise validate regex. */
function nullableHexColor() {
  return z.preprocess((value) => {
    const trimmed = trimIfString(value);
    return trimmed === "" ? null : trimmed;
  }, z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional());
}

/** Nullable integer: blank/NaN → null, otherwise validate range. */
function nullableInt(min: number, max: number) {
  return z.preprocess((value) => {
    if (value == null || value === "") return null;
    if (typeof value === "number" && Number.isNaN(value)) return null;
    return value;
  }, z.number().int().min(min).max(max).nullable());
}

function normalizeAddressInput(value: unknown) {
  if (value == null) return null;
  if (typeof value !== "object") return value;

  const current = value as Record<string, unknown>;
  const normalized = {
    street: typeof current.street === "string" ? current.street.trim() : current.street,
    city: typeof current.city === "string" ? current.city.trim() : current.city,
    state: typeof current.state === "string" ? current.state.trim() : current.state,
    zip: typeof current.zip === "string" ? current.zip.trim() : current.zip,
    country: typeof current.country === "string" ? current.country.trim().toUpperCase() : current.country,
  };

  const isEmpty = Object.values(normalized).every((field) => field == null || field === "");
  return isEmpty ? null : normalized;
}

/* ------------------------------------------------------------------ */
/*  Shared sub-schemas                                                 */
/* ------------------------------------------------------------------ */

export const addressSchema = z.object({
  street: z.string().trim().min(1, "Street is required.").max(255),
  city: z.string().trim().min(1, "City is required.").max(100),
  state: z.string().trim().min(1, "State is required.").max(100),
  zip: z.string().trim().min(1, "ZIP code is required.").max(20),
  country: z.string().trim().length(2, "Country must be a 2-letter code."), // ISO 3166-1 alpha-2
});

const optionalAddressSchema = z.preprocess(normalizeAddressInput, addressSchema.nullable().optional());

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

/* ------------------------------------------------------------------ */
/*  Plan tier ranking + per-feature requirements                       */
/* ------------------------------------------------------------------ */

/** Numeric ordering of plan tiers. Higher rank = more permissive plan. */
export const TIER_RANK = {
  trial: 0,
  starter: 1,
  professional: 2,
  enterprise: 3,
} as const;

/**
 * Minimum plan tier required to enable each feature flag. Used by both
 * the Features tab (to disable toggles) and tenant.updateFeatures (to
 * reject server-side). The single source of truth lives here so the two
 * sides cannot drift.
 */
export const FEATURE_TIER_REQUIREMENTS: Record<keyof z.infer<typeof featureFlagsSchema>, keyof typeof TIER_RANK> = {
  qcModule: "starter",
  gpsTracking: "starter",
  creditCheck: "professional",
  driverHos: "starter",
  asphaltModule: "professional",
  pumpScheduling: "professional",
  customerPortal: "professional",
  advancedAnalytics: "enterprise",
};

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

/**
 * Supported tenant timezones. Single source of truth shared by the
 * Operations tab Select and the backend `supportedTimezoneSchema` so the
 * frontend list and the backend enum can never drift.
 */
export const SUPPORTED_TIMEZONES = [
  { value: "America/New_York",    label: "Eastern (US)" },
  { value: "America/Chicago",     label: "Central (US)" },
  { value: "America/Denver",      label: "Mountain (US)" },
  { value: "America/Los_Angeles", label: "Pacific (US)" },
  { value: "America/Phoenix",     label: "Arizona (US)" },
  { value: "America/Anchorage",   label: "Alaska (US)" },
  { value: "Pacific/Honolulu",    label: "Hawaii (US)" },
] as const;

export const supportedTimezoneSchema = z.enum(
  SUPPORTED_TIMEZONES.map((tz) => tz.value) as [string, ...string[]],
);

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

export const platformTenantActionSchema = z.enum(["suspend", "reactivate"]);

/* ------------------------------------------------------------------ */
/*  Tenant update schema (partial patch)                               */
/* ------------------------------------------------------------------ */

export const createPlatformTenantSchema = z.object({
  name: z.string().trim().min(1, "Company name is required.").max(255),
  slug: z.string().trim().min(3).max(64).regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens."),
  timezone: z.string().trim().min(1, "Timezone is required."),
  ownerName: z.string().trim().min(1, "Owner name is required.").max(255),
  ownerEmail: z.string().trim().email("Enter a valid owner email.").max(320),
  planTier: planTierSchema.optional(),
  trialDays: z.number().int().min(1).max(365).optional(),
});

export const platformTenantStatusUpdateSchema = z.object({
  tenantId: z.string().min(1),
  action: platformTenantActionSchema,
});

export const platformTenantReinviteOwnerSchema = z.object({
  tenantId: z.string().min(1),
});

export const tenantOrganizationSchema = z.object({
  // A. Identity
  name: z.string().trim().min(1, "Company name is required.").max(255),
  legalName: nullableStr(255),
  logoUrl: nullableUrl(),
  brandColor: nullableHexColor(),

  // B. Contact
  primaryEmail: z.string().trim().min(1, "Primary email is required.").email("Enter a valid email address."),
  billingEmail: nullableEmail(),
  phone: nullableStr(30),
  website: nullableUrl(),
  address: optionalAddressSchema,

  // C. Business Profile — Industry
  dotNumber: nullableStr(20),
  mcNumber: nullableStr(20),
  taxId: nullableStr(50),
  naicsCode: nullableStr(6),
  nrmcaMemberId: nullableStr(50),
});

export const tenantOperationsSchema = z.object({
  timezone: supportedTimezoneSchema,
  locale: z.string().trim().min(2).max(10),
  unitSystem: unitSystemSchema,
  currency: z.string().trim().length(3, "Currency must be a 3-letter code."),
  fiscalYearStartMonth: z.number().int().min(1).max(12),
  dispatchMode: dispatchModeSchema,
  copilotConfidenceThreshold: z.number().min(0).max(1),
  serviceRadiusMiles: nullableInt(1, 200),
  operatesOwnFleet: z.boolean(),
  hasCentralDispatch: z.boolean(),
  operationalDefaults: operationalDefaultsSchema,
});

export const tenantSecuritySchema = z.object({
  ssoEnabled: z.boolean(),
  mfaRequired: z.boolean(),
  dataRetentionDays: z.number().int().min(180).max(3650),
});

export const tenantUpdateSchema = tenantOrganizationSchema.partial()
  .merge(tenantOperationsSchema.partial())
  .merge(tenantSecuritySchema.partial());

export type TenantUpdateInput = z.infer<typeof tenantUpdateSchema>;
export type TenantOrganizationInput = z.infer<typeof tenantOrganizationSchema>;
export type TenantOperationsInput = z.infer<typeof tenantOperationsSchema>;
export type TenantSecurityInput = z.infer<typeof tenantSecuritySchema>;
export type FeatureFlagsInput = z.infer<typeof featureFlagsSchema>;
export type OperationalDefaultsInput = z.infer<typeof operationalDefaultsSchema>;
export type CreatePlatformTenantInput = z.infer<typeof createPlatformTenantSchema>;
export type PlatformTenantActionInput = z.infer<typeof platformTenantStatusUpdateSchema>;
export type PlatformTenantReinviteOwnerInput = z.infer<typeof platformTenantReinviteOwnerSchema>;
