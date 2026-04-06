import assert from "node:assert/strict";
import test from "node:test";

import type { TenantMembership, User } from "@dcop/types";

import type { ApiEnv } from "../config";
import { provisionWorkOSUser } from "./workos";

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
    acceptedAt: null,
    status: "pending",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    ...overrides,
  };
}

const workosProfile = {
  id: "wos_1",
  email: "dispatch@example.com",
  firstName: "Dispatch",
  lastName: "User",
  profilePictureUrl: null,
};

test("provisionWorkOSUser rejects unknown users in production", async () => {
  const result = await provisionWorkOSUser(
    { NODE_ENV: "production" } as ApiEnv,
    {} as never,
    workosProfile,
    {
      user: {
        getByWorkosId: async () => null,
        getByEmail: async () => null,
        create: async () => {
          throw new Error("create should not be called in production");
        },
      } as never,
      membership: {} as never,
    },
  );

  assert.deepEqual(result, { status: "rejected", reason: "not_invited" });
});

test("provisionWorkOSUser activates pending memberships on first successful login", async () => {
  let activateCalls = 0;
  let listCalls = 0;

  const linkedUser = makeUser({ workosUserId: "wos_1", name: "Dispatch User" });
  const pendingMembership = makeMembership();
  const activeMembership = makeMembership({
    status: "active",
    acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
  });

  const result = await provisionWorkOSUser(
    { NODE_ENV: "production" } as ApiEnv,
    {} as never,
    workosProfile,
    {
      user: {
        getByWorkosId: async () => null,
        getByEmail: async () => makeUser(),
        linkWorkosUser: async () => linkedUser,
      } as never,
      membership: {
        listByUser: async () => {
          listCalls += 1;
          return listCalls === 1 ? [pendingMembership] : [activeMembership];
        },
        activatePendingForUser: async () => {
          activateCalls += 1;
          return [activeMembership];
        },
      } as never,
    },
  );

  assert.equal(activateCalls, 1);
  assert.deepEqual(result, { status: "authorized", user: linkedUser });
});

test("provisionWorkOSUser auto-provisions a default tenant membership in non-production", async () => {
  let createdMembershipTenantId: string | null = null;
  let activateCalls = 0;
  let listCalls = 0;

  const createdUser = makeUser({ id: "usr_new", workosUserId: "wos_1" });
  const activeMembership = makeMembership({
    id: "mem_new",
    userId: "usr_new",
    status: "active",
    acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
  });

  const result = await provisionWorkOSUser(
    { NODE_ENV: "development" } as ApiEnv,
    {} as never,
    workosProfile,
    {
      user: {
        getByWorkosId: async () => null,
        getByEmail: async () => null,
        create: async () => createdUser,
      } as never,
      membership: {
        create: async (_id: string, tenantId: string) => {
          createdMembershipTenantId = tenantId;
          return makeMembership({ id: "mem_new", tenantId, userId: "usr_new" });
        },
        listByUser: async () => {
          listCalls += 1;
          return listCalls === 1
            ? [makeMembership({ id: "mem_new", tenantId: "tenant_dev", userId: "usr_new" })]
            : [activeMembership];
        },
        activatePendingForUser: async () => {
          activateCalls += 1;
          return [activeMembership];
        },
      } as never,
    },
    "tenant_dev",
  );

  assert.equal(createdMembershipTenantId, "tenant_dev");
  assert.equal(activateCalls, 1);
  assert.deepEqual(result, { status: "authorized", user: createdUser });
});
