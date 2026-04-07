import assert from "node:assert/strict";
import test from "node:test";

import type { Tenant, TenantOperationsInput, TenantSecurityInput } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { tenantRouter } from "./tenant";

function makeTenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: "tenant_1",
    slug: "demo-tenant",
    name: "Chicago Central Ready Mix",
    legalName: null,
    externalId: null,
    logoUrl: null,
    brandColor: null,
    companyType: "producer",
    businessLines: ["ready_mix"],
    primaryEmail: "dispatch@demo.dcop.dev",
    billingEmail: null,
    phone: null,
    website: null,
    address: null,
    dotNumber: null,
    mcNumber: null,
    taxId: null,
    naicsCode: null,
    nrmcaMemberId: null,
    certifications: null,
    stateContractorLicenses: null,
    dotPrequalifications: null,
    plantCount: 1,
    fleetSize: 12,
    driverCount: 14,
    serviceRadiusMiles: 45,
    operatesOwnFleet: true,
    hasCentralDispatch: true,
    stripeCustomerId: null,
    billingProvider: "stripe",
    planTier: "trial",
    planSeats: 5,
    planPlantLimit: 1,
    planTruckLimit: 10,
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
    ssoEnabled: false,
    ssoProvider: null,
    ssoConnectionId: null,
    ssoDomain: null,
    mfaRequired: false,
    dataRetentionDays: 2555,
    dataResidencyRegion: null,
    status: "active",
    onboardingStep: null,
    onboardingCompletedAt: null,
    trialStart: null,
    trialEnd: null,
    activatedAt: null,
    suspendedAt: null,
    suspensionReason: null,
    churnedAt: null,
    churnReason: null,
    parentTenantId: null,
    tags: [],
    publicMetadata: {},
    privateMetadata: {},
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    createdBy: "usr_1",
    deletedAt: null,
    ...overrides,
  };
}

function makeOperationsInput(overrides: Partial<TenantOperationsInput> = {}): TenantOperationsInput {
  return {
    timezone: "America/Chicago",
    locale: "en-US",
    unitSystem: "imperial",
    currency: "USD",
    fiscalYearStartMonth: 1,
    dispatchMode: "copilot_auto",
    copilotConfidenceThreshold: 0.9,
    serviceRadiusMiles: 55,
    operatesOwnFleet: false,
    hasCentralDispatch: true,
    operationalDefaults: {
      defaultDrumTimeLimitMin: 100,
      shortLoadThresholdYd: 3,
      overtimeStartHour: 18,
      saturdayRateMultiplier: 1.75,
      defaultPourWindowMin: 75,
      minLoadSizeYd: 1,
      maxLoadsPerTruck: 11,
      washoutTimeSec: 360,
    },
    ...overrides,
  };
}

function makeSecurityInput(overrides: Partial<TenantSecurityInput> = {}): TenantSecurityInput {
  return {
    ssoEnabled: false,
    mfaRequired: true,
    dataRetentionDays: 365,
    ...overrides,
  };
}

interface AuditAppendCall {
  resource: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  detail: Record<string, unknown> | null;
}

function makeContext(overrides?: {
  tenant?: Tenant;
  onUpdate?: (input: Record<string, unknown>) => void;
  onUpdateOperations?: (input: TenantOperationsInput) => void;
  onUpdateOperationalDefaults?: () => void;
  auditCalls?: AuditAppendCall[];
}) {
  let currentTenant = overrides?.tenant ?? makeTenant();

  const repositories = {
    tenant: {
      getById: async () => currentTenant,
      getBySlug: async () => currentTenant,
      update: async (_tenantId: string, input: Record<string, unknown>) => {
        overrides?.onUpdate?.(input);
        currentTenant = { ...currentTenant, ...input } as Tenant;
        return currentTenant;
      },
      updateOperations: async (_tenantId: string, input: TenantOperationsInput) => {
        overrides?.onUpdateOperations?.(input);
        currentTenant = {
          ...currentTenant,
          ...input,
          operationalDefaults: input.operationalDefaults,
        };
        return currentTenant;
      },
      updateFeatures: async (_tenantId: string, _input: unknown) => currentTenant,
      updateOperationalDefaults: async () => {
        overrides?.onUpdateOperationalDefaults?.();
        return currentTenant;
      },
    },
    auditLog: {
      append: async (
        _id: string,
        entry: {
          resource: string;
          action: string;
          entityType: string | null;
          entityId: string | null;
          detail: Record<string, unknown> | null;
        },
      ) => {
        overrides?.auditCalls?.push({
          resource: entry.resource,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          detail: entry.detail,
        });
        return undefined as never;
      },
    },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "admin" } as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session: {
      userId: "usr_1",
      membershipId: "mem_1",
      tenantId: "tenant_1",
      email: "admin@demo.dcop.dev",
      name: "Admin User",
      roles: [],
      plantScope: "all",
      effectivePermissions: {
        settings: ["read", "write", "delete"],
      },
    },
    publish: () => undefined,
  } satisfies Context;
}

test("tenant.updateOperations uses the atomic repository update path", async () => {
  let updateCalls = 0;
  let updateOperationsCalls = 0;
  let updateOperationalDefaultsCalls = 0;

  const caller = tenantRouter.createCaller(
    makeContext({
      onUpdate: () => {
        updateCalls += 1;
      },
      onUpdateOperations: () => {
        updateOperationsCalls += 1;
      },
      onUpdateOperationalDefaults: () => {
        updateOperationalDefaultsCalls += 1;
      },
    }),
  );

  await caller.updateOperations(makeOperationsInput());

  assert.equal(updateOperationsCalls, 1);
  assert.equal(updateCalls, 0);
  assert.equal(updateOperationalDefaultsCalls, 0);
});

test("tenant.updateSecurity rejects enabling SSO before setup is complete", async () => {
  const caller = tenantRouter.createCaller(
    makeContext({
      tenant: makeTenant({
        ssoProvider: null,
        ssoConnectionId: null,
        ssoDomain: null,
      }),
    }),
  );

  await assert.rejects(
    () => caller.updateSecurity(makeSecurityInput({ ssoEnabled: true })),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "BAD_REQUEST" &&
      error.message === "SSO must be configured before it can be enabled.",
  );
});

test("tenant.updateSecurity persists when SSO is configured", async () => {
  let updatedPayload: Record<string, unknown> | null = null;
  const caller = tenantRouter.createCaller(
    makeContext({
      tenant: makeTenant({
        ssoProvider: "okta",
        ssoConnectionId: "conn_123",
        ssoDomain: "acmeready.com",
      }),
      onUpdate: (input) => {
        updatedPayload = input;
      },
    }),
  );

  await caller.updateSecurity(makeSecurityInput({ ssoEnabled: true }));

  assert.deepEqual(updatedPayload, makeSecurityInput({ ssoEnabled: true }));
});

/* ------------------------------------------------------------------ */
/*  Audit logging                                                      */
/* ------------------------------------------------------------------ */

test("tenant.updateOrganization writes an audit log entry with the input", async () => {
  const auditCalls: AuditAppendCall[] = [];
  const caller = tenantRouter.createCaller(makeContext({ auditCalls }));

  await caller.updateOrganization({
    name: "Acme Ready Mix",
    legalName: "Acme Ready Mix LLC",
    logoUrl: null,
    brandColor: null,
    primaryEmail: "ops@acme.test",
    billingEmail: null,
    phone: null,
    website: null,
    address: null,
    dotNumber: null,
    mcNumber: null,
    nrmcaMemberId: null,
    taxId: null,
    naicsCode: null,
  });

  assert.equal(auditCalls.length, 1);
  assert.equal(auditCalls[0]?.resource, "settings");
  assert.equal(auditCalls[0]?.action, "write");
  assert.equal(auditCalls[0]?.entityType, "tenant");
  assert.equal(auditCalls[0]?.entityId, "tenant_1");
  assert.equal((auditCalls[0]?.detail as { action: string }).action, "updateOrganization");
});

test("tenant.updateSecurity does NOT write an audit log entry when the SSO precondition fails", async () => {
  const auditCalls: AuditAppendCall[] = [];
  const caller = tenantRouter.createCaller(
    makeContext({
      auditCalls,
      tenant: makeTenant({
        ssoProvider: null,
        ssoConnectionId: null,
        ssoDomain: null,
      }),
    }),
  );

  await assert.rejects(
    () => caller.updateSecurity(makeSecurityInput({ ssoEnabled: true })),
    (error: unknown) =>
      error instanceof TRPCError
      && error.code === "BAD_REQUEST"
      && error.message === "SSO must be configured before it can be enabled.",
  );

  assert.equal(auditCalls.length, 0);
});

test("tenant.updateSecurity writes an audit log entry when SSO is enabled successfully", async () => {
  const auditCalls: AuditAppendCall[] = [];
  const caller = tenantRouter.createCaller(
    makeContext({
      auditCalls,
      tenant: makeTenant({
        ssoProvider: "okta",
        ssoConnectionId: "conn_123",
        ssoDomain: "acmeready.com",
      }),
    }),
  );

  await caller.updateSecurity(makeSecurityInput({ ssoEnabled: true }));

  assert.equal(auditCalls.length, 1);
  assert.equal(auditCalls[0]?.resource, "settings");
  assert.equal(auditCalls[0]?.entityType, "tenant");
  assert.equal((auditCalls[0]?.detail as { action: string }).action, "updateSecurity");
  assert.equal(((auditCalls[0]?.detail as { changes: { ssoEnabled: boolean } }).changes).ssoEnabled, true);
});

/* ------------------------------------------------------------------ */
/*  Feature flag plan-tier gating                                      */
/* ------------------------------------------------------------------ */

const ALL_FEATURES_OFF = {
  qcModule: false,
  gpsTracking: false,
  creditCheck: false,
  driverHos: false,
  asphaltModule: false,
  pumpScheduling: false,
  customerPortal: false,
  advancedAnalytics: false,
} as const;

test("tenant.updateFeatures rejects an enterprise-only feature on a trial tenant", async () => {
  const caller = tenantRouter.createCaller(
    makeContext({ tenant: makeTenant({ planTier: "trial" }) }),
  );

  await assert.rejects(
    () => caller.updateFeatures({ ...ALL_FEATURES_OFF, advancedAnalytics: true }),
    (error: unknown) =>
      error instanceof TRPCError
      && error.code === "FORBIDDEN"
      && error.message.includes("advancedAnalytics")
      && error.message.includes("trial"),
  );
});

test("tenant.updateFeatures allows a professional-tier feature on a professional tenant", async () => {
  const caller = tenantRouter.createCaller(
    makeContext({ tenant: makeTenant({ planTier: "professional" }) }),
  );

  // Should not throw
  await caller.updateFeatures({ ...ALL_FEATURES_OFF, creditCheck: true });
});
