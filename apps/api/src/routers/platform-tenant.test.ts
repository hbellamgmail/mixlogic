import assert from "node:assert/strict";
import test from "node:test";

import type {
  PlatformTenantDetail,
  PlatformTenantSummary,
  Tenant,
  User,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { platformTenantRouter } from "./platform-tenant";

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "usr_platform",
    workosUserId: "wos_platform",
    email: "platform@example.com",
    name: "Platform Admin",
    avatarUrl: null,
    status: "active",
    platformRole: "platform_admin",
    lastLoginAt: new Date("2026-04-05T00:00:00.000Z"),
    createdAt: new Date("2026-04-05T00:00:00.000Z"),
    updatedAt: new Date("2026-04-05T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeTenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: "tenant_1",
    slug: "tenant-one",
    name: "Tenant One",
    legalName: null,
    externalId: null,
    logoUrl: null,
    brandColor: null,
    companyType: "producer",
    businessLines: ["ready_mix"],
    primaryEmail: "owner@example.com",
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
    fleetSize: 4,
    driverCount: 4,
    serviceRadiusMiles: null,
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
    status: "pending_setup",
    onboardingStep: "company_info",
    onboardingCompletedAt: null,
    trialStart: new Date("2026-04-01T00:00:00.000Z"),
    trialEnd: new Date("2026-04-15T00:00:00.000Z"),
    activatedAt: null,
    suspendedAt: null,
    suspensionReason: null,
    churnedAt: null,
    churnReason: null,
    parentTenantId: null,
    tags: [],
    publicMetadata: {},
    privateMetadata: {},
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-05T00:00:00.000Z"),
    createdBy: "usr_platform",
    deletedAt: null,
    ...overrides,
  };
}

function makePlatformSummary(overrides: Partial<PlatformTenantSummary> = {}): PlatformTenantSummary {
  return {
    tenantId: "tenant_1",
    slug: "tenant-one",
    name: "Tenant One",
    status: "pending_setup",
    onboardingStep: "company_info",
    onboardingState: "owner_invite_pending",
    onboardingCompletedAt: null,
    timezone: "America/Chicago",
    planTier: "trial",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-05T00:00:00.000Z"),
    memberCount: 1,
    owner: {
      membershipId: "mem_owner",
      userId: "usr_owner",
      name: "Alex Owner",
      email: "owner@example.com",
      status: "pending",
      role: "owner",
      invitedAt: new Date("2026-04-01T00:00:00.000Z"),
      acceptedAt: null,
    },
    ownerInvitePending: true,
    needsOwnerAction: true,
    attentionReason: "Owner invite pending for 4d",
    ...overrides,
  };
}

function makePlatformDetail(overrides: Partial<PlatformTenantDetail> = {}): PlatformTenantDetail {
  return {
    tenant: makeTenant(),
    owner: makePlatformSummary().owner,
    memberCount: 1,
    ownerInvitePending: true,
    needsOwnerAction: true,
    attentionReason: "Owner invite pending for 4d",
    onboardingState: "owner_invite_pending",
    members: [],
    ...overrides,
  };
}

function makeCaller({
  user = makeUser(),
  repositories,
}: {
  user?: User;
  repositories: Partial<Record<keyof Context["repositories"], unknown>>;
}) {
  return platformTenantRouter.createCaller({
    env: {} as Context["env"],
    requestedTenantId: null,
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user,
    membership: null,
    session: null,
    clients: {
      database: { configured: true, connectionString: null, pool: null, db: {} },
      redis: { configured: false, url: null },
    } as Context["clients"],
    repositories: repositories as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context);
}

test("platformTenant.list rejects non-platform users", async () => {
  const caller = makeCaller({
    user: makeUser({ platformRole: "member" }),
    repositories: {
      platformTenant: {
        list: async () => [],
      },
    },
  });

  await assert.rejects(() => caller.list(), (error: unknown) => {
    assert.ok(error instanceof TRPCError);
    assert.equal(error.code, "FORBIDDEN");
    return true;
  });
});

test("platformTenant.list returns tenant queue summaries for platform admins", async () => {
  const caller = makeCaller({
    repositories: {
      platformTenant: {
        list: async () => [
          makePlatformSummary(),
          makePlatformSummary({
            tenantId: "tenant_2",
            slug: "tenant-two",
            name: "Tenant Two",
            status: "active",
            onboardingState: "completed",
            ownerInvitePending: false,
            needsOwnerAction: false,
            attentionReason: null,
          }),
        ],
      },
    },
  });

  const result = await caller.list();

  assert.equal(result.length, 2);
  assert.equal(result[0]?.owner?.email, "owner@example.com");
  assert.equal(result[1]?.status, "active");
});

test("platformTenant.get returns tenant detail for platform admins", async () => {
  const detail = makePlatformDetail();
  const caller = makeCaller({
    repositories: {
      platformTenant: {
        getSummary: async () => makePlatformSummary(),
      },
      tenant: {
        getById: async () => detail.tenant,
      },
      member: {
        listByTenant: async () => detail.members,
      },
    },
  });

  const result = await caller.get({ tenantId: "tenant_1" });

  assert.equal(result.tenant.id, "tenant_1");
  assert.equal(result.onboardingState, "owner_invite_pending");
});
