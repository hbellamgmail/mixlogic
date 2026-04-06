import assert from "node:assert/strict";
import test from "node:test";

import type {
  TenantMemberDetail,
  Tenant,
  TenantMembership,
  User,
  UserSession,
} from "@dcop/types";

import type { Context } from "../context";
import { userRouter } from "./user";

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "usr_1",
    workosUserId: null,
    email: "dispatch@example.com",
    name: "Dispatch User",
    avatarUrl: null,
    status: "active",
    platformRole: "member",
    lastLoginAt: null,
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeMembership(overrides: Partial<TenantMembership> = {}): TenantMembership {
  return {
    id: "mem_1",
    tenantId: "tenant_1",
    userId: "usr_1",
    role: "admin",
    invitedBy: "usr_admin",
    invitedAt: new Date("2026-04-01T00:00:00.000Z"),
    acceptedAt: new Date("2026-04-01T00:00:00.000Z"),
    status: "active",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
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
    primaryEmail: "dispatch@example.com",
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
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    createdBy: "usr_admin",
    deletedAt: null,
    ...overrides,
  };
}

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "dispatch@example.com",
    name: "Dispatch User",
    roles: [],
    plantScope: "all",
    effectivePermissions: {
      settings: ["read", "write"],
    },
    ...overrides,
  };
}

function makeMemberDetail(overrides: Partial<TenantMemberDetail> = {}): TenantMemberDetail {
  return {
    membershipId: "mem_1",
    userId: "usr_1",
    name: "Dispatch User",
    email: "dispatch@example.com",
    status: "pending",
    invitedAt: new Date("2026-04-01T00:00:00.000Z"),
    acceptedAt: null,
    roles: [
      {
        id: "role_1",
        slug: "admin",
        name: "Administrator",
        isSystem: true,
      },
    ],
    plantScopeMode: "selected",
    plantIds: ["plant_1"],
    plantNames: ["Plant 1"],
    role: "viewer",
    invitedBy: "usr_admin",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    ...overrides,
  };
}

test("user.me returns membership summaries needed for tenant selection", async () => {
  const memberships = [
    makeMembership(),
    makeMembership({ id: "mem_2", tenantId: "tenant_2" }),
  ];

  const caller = userRouter.createCaller({
    env: {} as Context["env"],
    requestedTenantId: null,
    tenantId: "tenant_1",
    tenantSelectionRequired: true,
    user: makeUser(),
    membership: null,
    session: null,
    clients: {} as Context["clients"],
    repositories: {
      membership: {
        listByUser: async () => memberships,
      },
      tenant: {
        getById: async (tenantId: string) =>
          tenantId === "tenant_1"
            ? makeTenant()
            : makeTenant({ id: "tenant_2", slug: "tenant-two", name: "Tenant Two" }),
      },
    } as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context);

  const result = await caller.me();

  assert.equal(result.memberships.length, 2);
  assert.equal(result.memberships[0]?.tenant.name, "Tenant One");
  assert.equal(result.activeMembership, null);
  assert.equal(result.tenantSelectionRequired, true);
});

test("user.invite assigns roles and scope through the membership id", async () => {
  const createdMembership = makeMembership({ status: "pending" });
  let replaceRoleMembershipId: string | null = null;
  let replaceScopeMembershipId: string | null = null;

  const caller = userRouter.createCaller({
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: makeUser({ id: "usr_admin", email: "admin@example.com" }),
    membership: makeMembership({ id: "mem_admin", userId: "usr_admin" }),
    session: makeSession({ userId: "usr_admin", membershipId: "mem_admin", email: "admin@example.com", name: "Admin User" }),
    clients: {} as Context["clients"],
    repositories: {
      role: {
        getById: async () => ({
          id: "role_1",
          tenantId: "tenant_1",
          slug: "admin",
          name: "Administrator",
          description: null,
          isSystem: true,
          permissions: { settings: ["read", "write"] },
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        }),
      },
      plant: {
        getById: async () => ({ id: "plant_1" }),
      },
      user: {
        getByEmail: async () => null,
        create: async () => makeUser(),
      },
      membership: {
        getByTenantAndUser: async () => null,
        create: async () => createdMembership,
      },
      userRole: {
        replaceMembershipRoles: async (membershipId: string) => {
          replaceRoleMembershipId = membershipId;
          return [];
        },
      },
      userPlantScope: {
        replaceMembershipScope: async (membershipId: string) => {
          replaceScopeMembershipId = membershipId;
          return [];
        },
      },
      auditLog: {
        append: async () => undefined,
      },
      member: {
        getById: async (membershipId: string) => makeMemberDetail({ membershipId }),
      },
    } as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context);

  const result = await caller.invite({
    email: "dispatch@example.com",
    name: "Dispatch User",
    roleIds: ["role_1"],
    plantIds: ["plant_1"],
  });

  assert.equal(result.membership.status, "pending");
  assert.equal(replaceRoleMembershipId, "mem_1");
  assert.equal(replaceScopeMembershipId, "mem_1");
});
