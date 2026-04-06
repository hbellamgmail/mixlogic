import assert from "node:assert/strict";
import test from "node:test";

import {
  roles,
  tenantMemberships,
  tenants,
  userRoles,
  users,
} from "@dcop/db";
import type {
  PlatformTenantSummary,
  Tenant,
  TenantMembership,
  User,
} from "@dcop/types";

import type { Context } from "../context";
import {
  createPlatformTenant,
  reinvitePlatformTenantOwner,
  updatePlatformTenantStatus,
} from "./platform-tenant-management";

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
    fleetSize: 1,
    driverCount: 1,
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

function makeSummary(overrides: Partial<PlatformTenantSummary> = {}): PlatformTenantSummary {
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
    attentionReason: "Owner invite pending",
    ...overrides,
  };
}

function makeMembership(overrides: Partial<TenantMembership> = {}): TenantMembership {
  return {
    id: "mem_owner",
    tenantId: "tenant_1",
    userId: "usr_owner",
    role: "owner",
    invitedBy: "usr_platform",
    invitedAt: new Date("2026-04-01T00:00:00.000Z"),
    acceptedAt: null,
    status: "pending",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-05T00:00:00.000Z"),
    ...overrides,
  };
}

function makeClients(fakeDb: Record<string, unknown>): Context["clients"] {
  return {
    database: { configured: true, connectionString: null, pool: null, db: fakeDb as never },
    redis: { configured: false, url: null },
  };
}

function makeInsertResult(returningValue: unknown) {
  return {
    returning: async () => returningValue,
    then(onFulfilled: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) {
      return Promise.resolve(undefined).then(onFulfilled, onRejected);
    },
  };
}

test("createPlatformTenant reuses an existing owner user and seeds the owner membership", async () => {
  const insertedTenants: Record<string, unknown>[] = [];
  const insertedRoles: Record<string, unknown>[] = [];
  const insertedMemberships: Record<string, unknown>[] = [];
  const insertedUserRoles: Record<string, unknown>[] = [];
  let auditCalls = 0;

  const fakeTx = {
    select() {
      return {
        from(table: unknown) {
          assert.equal(table, users);
          return {
            where() {
              return {
                async limit() {
                  return [{
                    id: "usr_existing_owner",
                    email: "owner@example.com",
                    name: "Alex Owner",
                    platformRole: "member",
                  }];
                },
              };
            },
          };
        },
      };
    },
    insert(table: unknown) {
      return {
        values(values: Record<string, unknown> | Record<string, unknown>[]) {
          const rows = Array.isArray(values) ? values : [values];
          if (table === tenants) insertedTenants.push(...rows);
          if (table === roles) insertedRoles.push(...rows);
          if (table === tenantMemberships) insertedMemberships.push(...rows);
          if (table === userRoles) insertedUserRoles.push(...rows);
          if (table === users) {
            return makeInsertResult(rows.map((row) => ({
              workosUserId: null,
              avatarUrl: null,
              lastLoginAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
              deletedAt: null,
              ...row,
            })));
          }
          return makeInsertResult(rows);
        },
      };
    },
  };

  const fakeDb = {
    async transaction<T>(handler: (tx: typeof fakeTx) => Promise<T>) {
      return handler(fakeTx);
    },
  };

  const ctx = {
    env: {} as Context["env"],
    requestedTenantId: null,
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: makeUser(),
    membership: null,
    session: null,
    clients: makeClients(fakeDb),
    repositories: {
      tenant: {
        getBySlug: async () => null,
        getById: async (tenantId: string) => makeTenant({
          id: tenantId,
          slug: String(insertedTenants[0]?.slug ?? "tenant-one"),
          name: String(insertedTenants[0]?.name ?? "Tenant One"),
          timezone: String(insertedTenants[0]?.timezone ?? "America/Chicago"),
        }),
      },
      platformTenant: {
        getSummary: async (tenantId: string) => makeSummary({
          tenantId,
          slug: String(insertedTenants[0]?.slug ?? "tenant-one"),
          name: String(insertedTenants[0]?.name ?? "Tenant One"),
          owner: {
            membershipId: String(insertedMemberships[0]?.id ?? "mem_owner"),
            userId: "usr_existing_owner",
            name: "Alex Owner",
            email: "owner@example.com",
            status: "pending",
            role: "owner",
            invitedAt: new Date("2026-04-05T00:00:00.000Z"),
            acceptedAt: null,
          },
        }),
      },
      member: {
        listByTenant: async () => [],
      },
      auditLog: {
        append: async () => {
          auditCalls += 1;
          return undefined as never;
        },
      },
    } as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context;

  const result = await createPlatformTenant(ctx as Context & { user: User }, {
    name: "Acme Ready Mix",
    slug: "acme-ready-mix",
    timezone: "America/Chicago",
    ownerName: "Alex Owner",
    ownerEmail: "owner@example.com",
    planTier: "trial",
    trialDays: 21,
  });

  assert.equal(insertedTenants.length, 1);
  assert.equal(insertedMemberships.length, 1);
  assert.equal(insertedMemberships[0]?.role, "owner");
  assert.equal(insertedMemberships[0]?.status, "pending");
  assert.ok(insertedRoles.some((role) => role.slug === "admin"));
  assert.equal(insertedUserRoles.length, 1);
  assert.equal(auditCalls, 1);
  assert.equal(result.tenant.slug, "acme-ready-mix");
  assert.equal(result.owner?.status, "pending");
});

test("reinvitePlatformTenantOwner resets the owner membership to pending", async () => {
  let currentOwnerStatus: TenantMembership["status"] = "revoked";
  let reinviteCalls = 0;

  const ctx = {
    env: {} as Context["env"],
    requestedTenantId: null,
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: makeUser(),
    membership: null,
    session: null,
    clients: makeClients({}),
    repositories: {
      platformTenant: {
        getSummary: async () => makeSummary({
          owner: {
            ...makeSummary().owner!,
            status: currentOwnerStatus,
          },
          ownerInvitePending: currentOwnerStatus === "pending",
        }),
      },
      membership: {
        reinvite: async () => {
          reinviteCalls += 1;
          currentOwnerStatus = "pending";
          return makeMembership({ status: "pending", acceptedAt: null });
        },
      },
      tenant: {
        getById: async () => makeTenant(),
      },
      member: {
        listByTenant: async () => [],
      },
      auditLog: {
        append: async () => undefined as never,
      },
    } as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context;

  const result = await reinvitePlatformTenantOwner(ctx as Context & { user: User }, "tenant_1");

  assert.equal(reinviteCalls, 1);
  assert.equal(result.owner?.status, "pending");
  assert.equal(result.ownerInvitePending, true);
});

test("updatePlatformTenantStatus stores pre-suspension status and restores it on reactivation", async () => {
  let currentTenant = makeTenant({ status: "active", privateMetadata: {} });
  const tenantUpdates: Record<string, unknown>[] = [];

  const fakeDb = {
    update(table: unknown) {
      assert.equal(table, tenants);
      return {
        set(values: Record<string, unknown>) {
          return {
            async where() {
              tenantUpdates.push(values);
              currentTenant = {
                ...currentTenant,
                ...values,
                privateMetadata: (values.privateMetadata as Record<string, unknown>) ?? currentTenant.privateMetadata,
              } as Tenant;
              return [];
            },
          };
        },
      };
    },
  };

  const repositories = {
    tenant: {
      getById: async () => currentTenant,
    },
    platformTenant: {
      getSummary: async () => makeSummary({
        status: currentTenant.status,
        ownerInvitePending: false,
        needsOwnerAction: false,
        attentionReason: currentTenant.status === "suspended" ? "Tenant is suspended" : null,
      }),
    },
    member: {
      listByTenant: async () => [],
    },
    auditLog: {
      append: async () => undefined as never,
    },
  } as unknown as Context["repositories"];

  const ctx = {
    env: {} as Context["env"],
    requestedTenantId: null,
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: makeUser(),
    membership: null,
    session: null,
    clients: makeClients(fakeDb),
    repositories,
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context;

  const suspended = await updatePlatformTenantStatus(ctx as Context & { user: User }, {
    tenantId: "tenant_1",
    action: "suspend",
  });

  assert.equal(suspended.tenant.status, "suspended");
  assert.equal(currentTenant.privateMetadata.preSuspensionStatus, "active");

  const reactivated = await updatePlatformTenantStatus(ctx as Context & { user: User }, {
    tenantId: "tenant_1",
    action: "reactivate",
  });

  assert.equal(tenantUpdates.length, 2);
  assert.equal(reactivated.tenant.status, "active");
  assert.equal(currentTenant.privateMetadata.preSuspensionStatus, undefined);
});
