# Tenant Entity — Full Design

> First entity to build. The isolation root for the entire dcop platform.
> Every downstream entity (Plant, Truck, Ticket, etc.) hangs off a Tenant.

---

## Current State

`packages/db/src/schema/core.ts` has a minimal tenant:

```ts
tenants: { id, slug, name, timezone, createdAt }
```

This document defines the full production tenant model.

---

## Design Principles

1. **Columns for things you query/filter.** DOT number, plan tier, status — these are filtered in middleware, dashboards, admin panels.
2. **JSONB for complex infrequently-queried structures.** State licenses, feature flags, operational defaults — accessed after tenant is loaded, never in WHERE clauses.
3. **Separate tables for things with their own lifecycle.** Subscriptions, SSO connections, audit logs — they change independently from the tenant record.
4. **Denormalize sparingly for hot-path checks.** `planTier` lives on tenant even though subscription table has full details, because every API request checks it.

---

## Schema by Category

### A. Identity

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| id | `text PK` | string | yes | UUID v7 (sortable). Already used as `tenantId` across all entities. |
| slug | `text UNIQUE` | string | yes | URL-safe identifier for tenant-scoped routes: `/org/{slug}/dispatch`. Lowercase alphanumeric + hyphens, max 63 chars. |
| name | `text` | string | yes | Display name shown in UI sidebar and headers. e.g. "Acme Concrete" |
| legalName | `text` | string \| null | no | Full legal entity name for contracts and invoices. e.g. "Acme Ready-Mix LLC" |
| externalId | `text` | string \| null | no | ID from the producer's own ERP/dispatch system. Follows the `externalId` pattern on all entities. |
| logoUrl | `text` | string \| null | no | Tenant logo for white-labeling. Shown in sidebar, reports, ticket printouts. |
| brandColor | `text` | string \| null | no | Primary hex color e.g. "#1E40AF". Used for tenant-specific accent in the UI. |

### B. Business Profile — General

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| companyType | `text` | "producer" \| "contractor" \| "supplier" \| "broker" | yes | Determines which modules are visible. Most dcop tenants are `producer`. |
| businessLines | `text[]` | string[] | yes | What they produce: `["ready_mix"]`, `["ready_mix", "asphalt"]`, `["ready_mix", "aggregates", "asphalt"]`. Drives module visibility. |
| primaryEmail | `text` | string | yes | Main company contact email. Account-level communications. |
| billingEmail | `text` | string \| null | no | Separate billing contact. Invoice and payment notifications. |
| phone | `text` | string \| null | no | Primary company phone. |
| website | `text` | string \| null | no | Company website URL. |
| address | `jsonb` | Address \| null | no | HQ address: `{ street, city, state, zip, country }`. |

### C. Business Profile — Industry Specific

These fields matter because ready-mix is a **federally regulated** industry. Every mixer truck on the road is subject to FMCSA/DOT oversight.

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| dotNumber | `text` | string \| null | no | USDOT number from FMCSA. Required for any fleet operating vehicles over 10,001 lbs — all mixer trucks qualify. Used for compliance lookups and safety rating. |
| mcNumber | `text` | string \| null | no | Motor Carrier number. Required for interstate commercial carriers. Some producers haul across state lines. |
| taxId | `text` | string \| null | no | Federal EIN. Needed for invoicing, W-9 compliance, and Stripe billing. |
| naicsCode | `text` | string \| null | no | North American Industry Classification. `327320` = Ready-Mix Concrete Manufacturing. Required for government reporting. |
| nrmcaMemberId | `text` | string \| null | no | National Ready Mixed Concrete Association membership. NRMCA members place ~70% of the nation's ready-mix. |
| certifications | `jsonb` | Certification[] \| null | no | Array of `{ type, id, expiresAt }`. Types: `nrmca_plant`, `nrmca_quality`, `nrmca_sustainability`, `iso_9001`, `leed`. |
| stateContractorLicenses | `jsonb` | StateLicense[] \| null | no | Array of `{ state, licenseNumber, licenseType, expiresAt }`. Requirements vary by state (e.g. California C-8). |
| dotPrequalifications | `jsonb` | DotPrequal[] \| null | no | Array of `{ stateDot, workClasses, maxCapacityRating, expiresAt }`. Required for public works / DOT jobs. |

### D. Operational Scale

These are denormalized counts used for **plan gating** (enforcing limits) and **onboarding context**. The source of truth for individual plants/trucks is the respective entity tables.

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| plantCount | `integer` | number | yes | Number of batch plants. Ranges from 1 (local producer) to 400+ (national). Used for plan tier enforcement. Default: 0. |
| fleetSize | `integer` | number | yes | Number of mixer trucks. Key sizing metric for plan pricing. Default: 0. |
| driverCount | `integer` | number | yes | Number of active drivers. Separate from fleet because driver:truck ratio varies. Default: 0. |
| serviceRadiusMiles | `integer` | number \| null | no | Typical delivery radius. Ready-mix has a hard time limit (drum time), so this is usually 30–60 miles. |
| operatesOwnFleet | `boolean` | boolean | yes | Owns trucks vs. uses third-party haulers. Affects which dispatch features apply. Default: true. |
| hasCentralDispatch | `boolean` | boolean | yes | Dispatches centrally vs. plant-by-plant. Determines dispatch UI config. Default: true. |

### E. Subscription & Billing

Detailed subscription state (periods, invoices, payment methods) belongs in a separate `subscriptions` table. These fields are **denormalized for the hot path** — every API request checks `planTier`.

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| stripeCustomerId | `text` | string \| null | no | Stripe Customer ID (`cus_xxx`). One Stripe Customer per tenant. |
| billingProvider | `text` | "stripe" \| "manual" \| "enterprise" | yes | Enterprise customers often use custom invoicing. Default: "stripe". |
| planTier | `text` | "trial" \| "starter" \| "professional" \| "enterprise" | yes | Denormalized from subscription for fast middleware checks. Default: "trial". |
| planSeats | `integer` | number | yes | Licensed dispatcher/user seats. Default: 5. |
| planPlantLimit | `integer` | number | yes | Max plants allowed on current plan. Default: 1. |
| planTruckLimit | `integer` | number | yes | Max trucks allowed on current plan. Default: 10. |
| billingCurrency | `text` | string | yes | ISO 4217: "USD", "CAD", "MXN". North American ready-mix crosses borders. Default: "USD". |
| taxExempt | `boolean` | boolean | yes | Some government or non-profit buyers. Default: false. |

### F. Configuration & Preferences

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| timezone | `text` | string | yes | IANA timezone e.g. "America/Chicago". Critical — dispatch runs on local time. Batch schedules, driver HOS, delivery windows all depend on this. |
| locale | `text` | string | yes | BCP-47 locale e.g. "en-US", "es-MX", "fr-CA". Drives number/date formatting and UI language. Default: "en-US". |
| unitSystem | `text` | "imperial" \| "metric" | yes | US uses cubic yards; Canada/international uses cubic meters. Affects all quantity displays across view models. Default: "imperial". |
| currency | `text` | string | yes | Operating currency for pricing/costing (may differ from billing currency). Default: "USD". |
| fiscalYearStartMonth | `smallint` | number | yes | 1–12. Affects YTD calculations like `Customer.ytdVolumeYd`. Default: 1 (January). |
| dispatchMode | `text` | "manual" \| "copilot_suggest" \| "copilot_auto" | yes | Controls copilot autonomy level. Aligns with `DecisionSource` type. Default: "copilot_suggest". |
| copilotConfidenceThreshold | `double precision` | number | yes | Minimum confidence (0–1) for auto-dispatch suggestions. Default: 0.85. |
| features | `jsonb` | FeatureFlags | yes | Tenant-scoped feature toggles: `{ qcModule, gpsTracking, creditCheck, driverHos, asphaltModule, pumpScheduling }`. Enables progressive rollout without schema changes. Default: all false except core. |
| operationalDefaults | `jsonb` | OperationalDefaults | yes | Catch-all for tenant-specific settings: `{ defaultDrumTimeLimitMin, shortLoadThresholdYd, overtimeStartHour, saturdayRateMultiplier, defaultPourWindowMin }`. Default: industry standards. |

### G. Security & Compliance

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| ssoEnabled | `boolean` | boolean | yes | Whether SSO is configured. Enterprise feature. Default: false. |
| ssoProvider | `text` | string \| null | no | IdP name: "okta", "azure_ad", "google", "onelogin". |
| ssoConnectionId | `text` | string \| null | no | WorkOS/Clerk SSO connection ID. |
| ssoDomain | `text` | string \| null | no | Verified email domain for auto-routing e.g. "acmeready.com". |
| mfaRequired | `boolean` | boolean | yes | Whether MFA is enforced for all org members. Default: false. |
| dataRetentionDays | `integer` | number | yes | How long to retain operational data. DOT requires 6 months for HOS; some want 7 years. Default: 2555 (7 years). |
| dataResidencyRegion | `text` | string \| null | no | "us-east", "us-west", "ca-central". Some customers require data to stay in specific regions. |

### H. Lifecycle & Onboarding

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| status | `text` | TenantStatus | yes | `pending_setup`, `trialing`, `active`, `past_due`, `suspended`, `churned`, `archived`. Default: "pending_setup". |
| onboardingStep | `text` | string \| null | no | Current step: `company_info`, `plants_setup`, `fleet_import`, `integration_connect`, `invite_team`, `completed`. |
| onboardingCompletedAt | `timestamptz` | Date \| null | no | When setup was finished. Measures time-to-value. |
| trialStart | `timestamptz` | Date \| null | no | When trial began. |
| trialEnd | `timestamptz` | Date \| null | no | When trial expires. Enables countdown UI and email reminders. |
| activatedAt | `timestamptz` | Date \| null | no | When they became a paying customer. Distinct from createdAt. |
| suspendedAt | `timestamptz` | Date \| null | no | When account was suspended. |
| suspensionReason | `text` | string \| null | no | "non_payment", "tos_violation", "security_incident", "customer_request". |
| churnedAt | `timestamptz` | Date \| null | no | When customer canceled. |
| churnReason | `text` | string \| null | no | "price", "competitor", "no_longer_needed", "poor_fit", "merged". |

### I. Metadata & Audit

| Column | DB Type | TS Type | Required | Notes |
|--------|---------|---------|----------|-------|
| parentTenantId | `text` | string \| null | no | FK → Tenant. For holding companies: CRH, Vulcan, CEMEX have regional subsidiaries that need linked but isolated tenants. |
| tags | `text[]` | string[] | no | Free-form segmentation: `["enterprise", "dot_work", "government"]`. |
| publicMetadata | `jsonb` | Record<string, unknown> | no | Extensible key-value readable from frontend. Following Clerk pattern. |
| privateMetadata | `jsonb` | Record<string, unknown> | no | Backend-only extensible data. Internal notes, sales tags, risk scores. |
| createdAt | `timestamptz` | Date | yes | Record creation. |
| updatedAt | `timestamptz` | Date | yes | Last modification. |
| createdBy | `text` | string \| null | no | FK → User who created the tenant. |
| deletedAt | `timestamptz` | Date \| null | no | Soft-delete. Never hard-delete tenants — they anchor all downstream data. |

---

## TypeScript Type Definition

```ts
// --- Supporting types ---

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string; // ISO 3166-1 alpha-2
}

export interface TenantCertification {
  type: "nrmca_plant" | "nrmca_quality" | "nrmca_sustainability" | "iso_9001" | "leed";
  id: string;
  expiresAt: Date | null;
}

export interface StateLicense {
  state: string;       // e.g. "CA", "TX"
  licenseNumber: string;
  licenseType: string; // e.g. "C-8", "General Contractor"
  expiresAt: Date | null;
}

export interface DotPrequalification {
  stateDot: string;           // e.g. "FDOT", "TxDOT"
  workClasses: string[];      // e.g. ["Concrete", "Grading"]
  maxCapacityRating: number | null;
  expiresAt: Date | null;
}

export interface FeatureFlags {
  qcModule: boolean;
  gpsTracking: boolean;
  creditCheck: boolean;
  driverHos: boolean;
  asphaltModule: boolean;
  pumpScheduling: boolean;
  customerPortal: boolean;
  advancedAnalytics: boolean;
}

export interface OperationalDefaults {
  defaultDrumTimeLimitMin: number;    // Industry standard: 90
  shortLoadThresholdYd: number;       // Typically 3–4 yd triggers short-load fee
  overtimeStartHour: number;          // e.g. 17 (5 PM)
  saturdayRateMultiplier: number;     // e.g. 1.5
  defaultPourWindowMin: number;       // e.g. 60
  minLoadSizeYd: number;              // Minimum load to dispatch, e.g. 1
  maxLoadsPerTruck: number;           // Daily cap, typically 8–12
  washoutTimeSec: number;             // Drum washout between loads, e.g. 300
}

export type TenantStatus =
  | "pending_setup"
  | "trialing"
  | "active"
  | "past_due"
  | "suspended"
  | "churned"
  | "archived";

export type CompanyType = "producer" | "contractor" | "supplier" | "broker";
export type BusinessLine = "ready_mix" | "asphalt" | "aggregates" | "precast" | "block" | "sand_gravel";
export type UnitSystem = "imperial" | "metric";
export type DispatchMode = "manual" | "copilot_suggest" | "copilot_auto";
export type BillingProvider = "stripe" | "manual" | "enterprise";
export type PlanTier = "trial" | "starter" | "professional" | "enterprise";

// --- Main entity ---

export interface Tenant {
  // A. Identity
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  externalId: string | null;
  logoUrl: string | null;
  brandColor: string | null;

  // B. Business Profile — General
  companyType: CompanyType;
  businessLines: BusinessLine[];
  primaryEmail: string;
  billingEmail: string | null;
  phone: string | null;
  website: string | null;
  address: Address | null;

  // C. Business Profile — Industry
  dotNumber: string | null;
  mcNumber: string | null;
  taxId: string | null;
  naicsCode: string | null;
  nrmcaMemberId: string | null;
  certifications: TenantCertification[] | null;
  stateContractorLicenses: StateLicense[] | null;
  dotPrequalifications: DotPrequalification[] | null;

  // D. Operational Scale
  plantCount: number;
  fleetSize: number;
  driverCount: number;
  serviceRadiusMiles: number | null;
  operatesOwnFleet: boolean;
  hasCentralDispatch: boolean;

  // E. Subscription & Billing
  stripeCustomerId: string | null;
  billingProvider: BillingProvider;
  planTier: PlanTier;
  planSeats: number;
  planPlantLimit: number;
  planTruckLimit: number;
  billingCurrency: string;
  taxExempt: boolean;

  // F. Configuration & Preferences
  timezone: string;
  locale: string;
  unitSystem: UnitSystem;
  currency: string;
  fiscalYearStartMonth: number;
  dispatchMode: DispatchMode;
  copilotConfidenceThreshold: number;
  features: FeatureFlags;
  operationalDefaults: OperationalDefaults;

  // G. Security & Compliance
  ssoEnabled: boolean;
  ssoProvider: string | null;
  ssoConnectionId: string | null;
  ssoDomain: string | null;
  mfaRequired: boolean;
  dataRetentionDays: number;
  dataResidencyRegion: string | null;

  // H. Lifecycle
  status: TenantStatus;
  onboardingStep: string | null;
  onboardingCompletedAt: Date | null;
  trialStart: Date | null;
  trialEnd: Date | null;
  activatedAt: Date | null;
  suspendedAt: Date | null;
  suspensionReason: string | null;
  churnedAt: Date | null;
  churnReason: string | null;

  // I. Metadata
  parentTenantId: string | null;
  tags: string[];
  publicMetadata: Record<string, unknown>;
  privateMetadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  deletedAt: Date | null;
}
```

---

## Indexes

| Index | Columns | Type | Reason |
|-------|---------|------|--------|
| `tenants_slug_idx` | slug | UNIQUE | URL routing lookups |
| `tenants_status_idx` | status | B-tree | Admin dashboard filtering |
| `tenants_plan_tier_idx` | planTier | B-tree | Plan-based queries |
| `tenants_stripe_idx` | stripeCustomerId | UNIQUE (where not null) | Webhook lookups from Stripe |
| `tenants_parent_idx` | parentTenantId | B-tree (where not null) | Holding company hierarchy |
| `tenants_dot_idx` | dotNumber | B-tree (where not null) | FMCSA compliance lookups |

---

## Separate Tables (Not on Tenant)

These have their own lifecycle and belong in dedicated tables linked by `tenantId`:

| Table | Why separate |
|-------|-------------|
| `subscriptions` | Subscription periods, renewal dates, Stripe subscription ID, MRR, cancel/trial dates change independently from tenant profile. |
| `sso_connections` | SAML endpoints, X.509 certificates, IdP metadata — complex config that changes on its own schedule. |
| `invoices` | Generated monthly, have their own status lifecycle (draft → sent → paid). |
| `audit_logs` | Append-only, high-volume. Separate table (possibly partitioned by time). |

---

## Default Values for New Tenant

```ts
const TENANT_DEFAULTS: Partial<Tenant> = {
  companyType: "producer",
  businessLines: ["ready_mix"],
  status: "pending_setup",
  planTier: "trial",
  planSeats: 5,
  planPlantLimit: 1,
  planTruckLimit: 10,
  billingProvider: "stripe",
  billingCurrency: "USD",
  taxExempt: false,
  timezone: "America/Chicago",
  locale: "en-US",
  unitSystem: "imperial",
  currency: "USD",
  fiscalYearStartMonth: 1,
  dispatchMode: "copilot_suggest",
  copilotConfidenceThreshold: 0.85,
  features: {
    qcModule: false,
    gpsTracking: true,
    creditCheck: false,
    driverHos: true,
    asphaltModule: false,
    pumpScheduling: false,
    customerPortal: false,
    advancedAnalytics: false,
  },
  operationalDefaults: {
    defaultDrumTimeLimitMin: 90,
    shortLoadThresholdYd: 4,
    overtimeStartHour: 17,
    saturdayRateMultiplier: 1.5,
    defaultPourWindowMin: 60,
    minLoadSizeYd: 1,
    maxLoadsPerTruck: 10,
    washoutTimeSec: 300,
  },
  plantCount: 0,
  fleetSize: 0,
  driverCount: 0,
  operatesOwnFleet: true,
  hasCentralDispatch: true,
  ssoEnabled: false,
  mfaRequired: false,
  dataRetentionDays: 2555, // 7 years
  tags: [],
  publicMetadata: {},
  privateMetadata: {},
};
```

---

## Plan Tier Feature Matrix

| Feature | Trial | Starter | Professional | Enterprise |
|---------|-------|---------|-------------|------------|
| Plants | 1 | 3 | 10 | Unlimited |
| Trucks | 10 | 25 | 100 | Unlimited |
| Seats | 5 | 10 | 50 | Unlimited |
| GPS Tracking | yes | yes | yes | yes |
| Driver HOS | yes | yes | yes | yes |
| Copilot Suggest | yes | yes | yes | yes |
| Copilot Auto | no | no | yes | yes |
| QC Module | no | yes | yes | yes |
| Credit Check | no | yes | yes | yes |
| Pump Scheduling | no | no | yes | yes |
| Asphalt Module | no | no | yes | yes |
| Customer Portal | no | no | yes | yes |
| Advanced Analytics | no | no | no | yes |
| SSO | no | no | no | yes |
| Custom Data Retention | no | no | no | yes |
| API Access | no | limited | full | full |
| Priority Support | no | no | yes | yes |

---

## Implementation Checklist

- [ ] Add `Tenant` interface and supporting types to `packages/types/src/entities.ts`
- [ ] Expand `tenants` table in `packages/db/src/schema/core.ts` with all columns
- [ ] Generate Drizzle migration
- [ ] Update seed script with realistic tenant fixture
- [ ] Create tenant repository with CRUD operations
- [ ] Add tenant middleware (resolve tenant from slug or auth context)
- [ ] Add plan limit enforcement middleware (check plantCount vs planPlantLimit, etc.)
- [ ] Wire into existing entities (all already have `tenantId` FK)

---

*Last updated: 2026-03-14*
