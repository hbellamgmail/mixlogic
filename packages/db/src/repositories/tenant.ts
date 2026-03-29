import { and, eq, isNull } from "drizzle-orm";

import type {
  FeatureFlags,
  OperationalDefaults,
  Tenant,
  TenantOperationsInput,
  TenantUpdateInput,
} from "@dcop/types";

import { tenants } from "../schema";
import { requireDatabase, type DatabaseClients } from "../client";

function mapTenant(row: typeof tenants.$inferSelect): Tenant {
  return {
    // A. Identity
    id: row.id,
    slug: row.slug,
    name: row.name,
    legalName: row.legalName,
    externalId: row.externalId,
    logoUrl: row.logoUrl,
    brandColor: row.brandColor,

    // B. Business Profile — General
    companyType: row.companyType as Tenant["companyType"],
    businessLines: (row.businessLines ?? ["ready_mix"]) as Tenant["businessLines"],
    primaryEmail: row.primaryEmail,
    billingEmail: row.billingEmail,
    phone: row.phone,
    website: row.website,
    address: row.address ?? null,

    // C. Business Profile — Industry
    dotNumber: row.dotNumber,
    mcNumber: row.mcNumber,
    taxId: row.taxId,
    naicsCode: row.naicsCode,
    nrmcaMemberId: row.nrmcaMemberId,
    certifications: row.certifications ?? null,
    stateContractorLicenses: row.stateContractorLicenses ?? null,
    dotPrequalifications: row.dotPrequalifications ?? null,

    // D. Operational Scale
    plantCount: row.plantCount,
    fleetSize: row.fleetSize,
    driverCount: row.driverCount,
    serviceRadiusMiles: row.serviceRadiusMiles,
    operatesOwnFleet: row.operatesOwnFleet,
    hasCentralDispatch: row.hasCentralDispatch,

    // E. Subscription & Billing
    stripeCustomerId: row.stripeCustomerId,
    billingProvider: row.billingProvider as Tenant["billingProvider"],
    planTier: row.planTier as Tenant["planTier"],
    planSeats: row.planSeats,
    planPlantLimit: row.planPlantLimit,
    planTruckLimit: row.planTruckLimit,
    billingCurrency: row.billingCurrency,
    taxExempt: row.taxExempt,

    // F. Configuration & Preferences
    timezone: row.timezone,
    locale: row.locale,
    unitSystem: row.unitSystem as Tenant["unitSystem"],
    currency: row.currency,
    fiscalYearStartMonth: row.fiscalYearStartMonth,
    dispatchMode: row.dispatchMode as Tenant["dispatchMode"],
    copilotConfidenceThreshold: row.copilotConfidenceThreshold,
    features: row.features,
    operationalDefaults: row.operationalDefaults,

    // G. Security & Compliance
    ssoEnabled: row.ssoEnabled,
    ssoProvider: row.ssoProvider,
    ssoConnectionId: row.ssoConnectionId,
    ssoDomain: row.ssoDomain,
    mfaRequired: row.mfaRequired,
    dataRetentionDays: row.dataRetentionDays,
    dataResidencyRegion: row.dataResidencyRegion,

    // H. Lifecycle
    status: row.status as Tenant["status"],
    onboardingStep: row.onboardingStep,
    onboardingCompletedAt: row.onboardingCompletedAt,
    trialStart: row.trialStart,
    trialEnd: row.trialEnd,
    activatedAt: row.activatedAt,
    suspendedAt: row.suspendedAt,
    suspensionReason: row.suspensionReason,
    churnedAt: row.churnedAt,
    churnReason: row.churnReason,

    // I. Metadata
    parentTenantId: row.parentTenantId,
    tags: row.tags ?? [],
    publicMetadata: row.publicMetadata ?? {},
    privateMetadata: row.privateMetadata ?? {},
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy,
    deletedAt: row.deletedAt,
  };
}

export interface TenantRepository {
  getById(tenantId: string): Promise<Tenant | null>;
  getBySlug(slug: string): Promise<Tenant | null>;
  update(tenantId: string, data: TenantUpdateInput): Promise<Tenant | null>;
  updateOperations(tenantId: string, data: TenantOperationsInput): Promise<Tenant | null>;
  updateFeatures(tenantId: string, features: FeatureFlags): Promise<Tenant | null>;
  updateOperationalDefaults(tenantId: string, defaults: OperationalDefaults): Promise<Tenant | null>;
}

export function createTenantRepository(clients: DatabaseClients): TenantRepository {
  return {
    async getById(tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(tenants)
        .where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
        .limit(1);

      return row ? mapTenant(row) : null;
    },

    async getBySlug(slug) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(tenants)
        .where(and(eq(tenants.slug, slug), isNull(tenants.deletedAt)))
        .limit(1);

      return row ? mapTenant(row) : null;
    },

    async update(tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenants)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
        .returning();

      return row ? mapTenant(row) : null;
    },

    async updateOperations(tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenants)
        .set({
          timezone: data.timezone,
          locale: data.locale,
          unitSystem: data.unitSystem,
          currency: data.currency,
          fiscalYearStartMonth: data.fiscalYearStartMonth,
          dispatchMode: data.dispatchMode,
          copilotConfidenceThreshold: data.copilotConfidenceThreshold,
          serviceRadiusMiles: data.serviceRadiusMiles ?? null,
          operatesOwnFleet: data.operatesOwnFleet,
          hasCentralDispatch: data.hasCentralDispatch,
          operationalDefaults: data.operationalDefaults,
          updatedAt: new Date(),
        })
        .where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
        .returning();

      return row ? mapTenant(row) : null;
    },

    async updateFeatures(tenantId, features) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenants)
        .set({ features, updatedAt: new Date() })
        .where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
        .returning();

      return row ? mapTenant(row) : null;
    },

    async updateOperationalDefaults(tenantId, defaults) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(tenants)
        .set({ operationalDefaults: defaults, updatedAt: new Date() })
        .where(and(eq(tenants.id, tenantId), isNull(tenants.deletedAt)))
        .returning();

      return row ? mapTenant(row) : null;
    },
  };
}
