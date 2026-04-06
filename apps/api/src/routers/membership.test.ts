import assert from "node:assert/strict";
import test from "node:test";

import type { TenantMembership, User, UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { membershipRouter } from "./membership";

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "usr_admin",
    workosUserId: "wos_admin",
    email: "admin@example.com",
    name: "Admin User",
    avatarUrl: null,
    status: "active",
    platformRole: "member",
    lastLoginAt: new Date("2026-04-01T00:00:00.000Z"),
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
    userId: "usr_target",
    role: "viewer",
    invitedBy: "usr_admin",
    invitedAt: new Date("2026-04-01T00:00:00.000Z"),
    acceptedAt: null,
    status: "pending",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_admin",
    membershipId: "mem_admin",
    tenantId: "tenant_1",
    email: "admin@example.com",
    name: "Admin User",
    roles: [],
    plantScope: "all",
    effectivePermissions: {
      settings: ["read", "write"],
    },
    ...overrides,
  };
}

test("membership.updateStatus rejects manually activating a pending invite", async () => {
  let updateCalled = false;

  const caller = membershipRouter.createCaller({
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: makeUser(),
    membership: makeMembership({ id: "mem_admin", userId: "usr_admin", status: "active", acceptedAt: new Date("2026-04-01T00:00:00.000Z") }),
    session: makeSession(),
    clients: {} as Context["clients"],
    repositories: {
      membership: {
        getById: async () => makeMembership(),
        updateStatus: async () => {
          updateCalled = true;
          return makeMembership({ status: "active", acceptedAt: new Date("2026-04-02T00:00:00.000Z") });
        },
      },
    } as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context);

  await assert.rejects(
    () => caller.updateStatus({ membershipId: "mem_1", status: "active" }),
    (error: unknown) =>
      error instanceof TRPCError
      && error.code === "BAD_REQUEST"
      && error.message.includes("Pending memberships become active only after the invited user signs in."),
  );

  assert.equal(updateCalled, false);
});
