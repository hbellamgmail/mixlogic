import assert from "node:assert/strict";
import test from "node:test";

import type {
  MembershipCreateInput,
  TenantMemberDetail,
  TenantMembership,
  User,
  UserSession,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { memberRouter } from "./member";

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
      settings: ["read", "write", "delete"],
      plant_ops: ["read"],
      dispatch: ["read", "write"],
    },
    ...overrides,
  };
}

function makeMemberDetail(overrides: Partial<TenantMemberDetail> = {}): TenantMemberDetail {
  return {
    membershipId: "mem_1",
    userId: "usr_target",
    name: "Dispatch User",
    email: "dispatch@example.com",
    status: "pending",
    invitedAt: new Date("2026-04-01T00:00:00.000Z"),
    acceptedAt: null,
    roles: [
      {
        id: "role_1",
        slug: "dispatcher",
        name: "Dispatcher",
        isSystem: true,
      },
    ],
    plantScopeMode: "selected",
    plantIds: ["plant_1"],
    plantNames: ["North Plant"],
    role: "viewer",
    invitedBy: "usr_admin",
    createdAt: new Date("2026-04-01T00:00:00.000Z"),
    updatedAt: new Date("2026-04-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeCaller(repositories: Partial<Record<keyof Context["repositories"], unknown>>) {
  return memberRouter.createCaller({
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: makeUser(),
    membership: makeMembership({ id: "mem_admin", userId: "usr_admin", status: "active", acceptedAt: new Date("2026-04-01T00:00:00.000Z") }),
    session: makeSession(),
    clients: {} as Context["clients"],
    repositories: repositories as unknown as Context["repositories"],
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context);
}

test("member.list returns tenant member summaries", async () => {
  const caller = makeCaller({
    member: {
      listByTenant: async () => [
        makeMemberDetail(),
        makeMemberDetail({
          membershipId: "mem_2",
          userId: "usr_second",
          email: "second@example.com",
          plantScopeMode: "all",
          plantIds: [],
          plantNames: [],
        }),
      ],
    },
  });

  const result = await caller.list();

  assert.equal(result.length, 2);
  assert.equal(result[0]?.roles[0]?.slug, "dispatcher");
  assert.equal(result[0]?.plantScopeMode, "selected");
  assert.equal(result[1]?.plantScopeMode, "all");
});

test("member.invite reuses an existing cross-tenant user and creates a pending membership", async () => {
  let createUserCalled = false;
  let membershipCreateInput: { tenantId: string; userId: string } | null = null;
  let replaceRolesMembershipId: string | null = null;
  let replaceScopeMembershipId: string | null = null;

  const caller = makeCaller({
    role: {
      getById: async () => ({
        id: "role_1",
        tenantId: "tenant_1",
        slug: "dispatcher",
        name: "Dispatcher",
        description: null,
        isSystem: true,
        permissions: { dispatch: ["read", "write"] },
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    },
    plant: {
      getById: async () => ({ id: "plant_1" }),
    },
    user: {
      getByEmail: async () => makeUser({ id: "usr_existing", email: "dispatch@example.com", name: "Dispatch User" }),
      create: async () => {
        createUserCalled = true;
        return makeUser({ id: "usr_created" });
      },
    },
    membership: {
      getByTenantAndUser: async () => null,
      create: async (id: string, tenantId: string, data: MembershipCreateInput) => {
        membershipCreateInput = { tenantId, userId: data.userId };
        return makeMembership({ id, tenantId, userId: data.userId, status: "pending" });
      },
    },
    userRole: {
      replaceMembershipRoles: async (membershipId: string) => {
        replaceRolesMembershipId = membershipId;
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
      append: async () => undefined as never,
    },
    member: {
      getById: async (membershipId: string) => makeMemberDetail({ membershipId, userId: "usr_existing" }),
    },
  });

  const result = await caller.invite({
    email: "dispatch@example.com",
    name: "Dispatch User",
    roleIds: ["role_1"],
    plantAccessMode: "selected",
    plantIds: ["plant_1"],
  });

  assert.equal(result.outcome, "invited");
  assert.equal(createUserCalled, false);
  assert.deepEqual(membershipCreateInput, { tenantId: "tenant_1", userId: "usr_existing" });
  assert.equal(replaceRolesMembershipId, result.member.membershipId);
  assert.equal(replaceScopeMembershipId, result.member.membershipId);
});

test("member.invite returns existing_member without mutating an existing tenant membership", async () => {
  let membershipCreateCalls = 0;
  let replaceRolesCalls = 0;
  let replaceScopeCalls = 0;
  let auditCalls = 0;

  const existingMembership = makeMembership({
    id: "mem_existing",
    status: "active",
    acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
  });

  const caller = makeCaller({
    role: {
      getById: async () => ({
        id: "role_1",
        tenantId: "tenant_1",
        slug: "dispatcher",
        name: "Dispatcher",
        description: null,
        isSystem: true,
        permissions: { dispatch: ["read", "write"] },
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    },
    user: {
      getByEmail: async () => makeUser({ id: "usr_existing", email: "dispatch@example.com", name: "Dispatch User" }),
    },
    membership: {
      getByTenantAndUser: async () => existingMembership,
      create: async () => {
        membershipCreateCalls += 1;
        return existingMembership;
      },
    },
    userRole: {
      replaceMembershipRoles: async () => {
        replaceRolesCalls += 1;
        return [];
      },
    },
    userPlantScope: {
      replaceMembershipScope: async () => {
        replaceScopeCalls += 1;
        return [];
      },
    },
    auditLog: {
      append: async () => {
        auditCalls += 1;
        return undefined as never;
      },
    },
    member: {
      getById: async () => makeMemberDetail({
        membershipId: "mem_existing",
        status: "active",
        acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
      }),
    },
  });

  const result = await caller.invite({
    email: "dispatch@example.com",
    name: "Dispatch User",
    roleIds: ["role_1"],
    plantAccessMode: "all",
    plantIds: [],
  });

  assert.equal(result.outcome, "existing_member");
  assert.equal(result.member.membershipId, "mem_existing");
  assert.equal(membershipCreateCalls, 0);
  assert.equal(replaceRolesCalls, 0);
  assert.equal(replaceScopeCalls, 0);
  assert.equal(auditCalls, 0);
});

test("member.updateAccess updates the targeted membership only", async () => {
  let roleMembershipId: string | null = null;
  let plantMembershipId: string | null = null;

  const caller = makeCaller({
    membership: {
      getById: async (membershipId: string) => makeMembership({
        id: membershipId,
        status: "active",
        acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
      }),
    },
    role: {
      getById: async () => ({
        id: "role_1",
        tenantId: "tenant_1",
        slug: "dispatcher",
        name: "Dispatcher",
        description: null,
        isSystem: true,
        permissions: { dispatch: ["read", "write"] },
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    },
    plant: {
      getById: async () => ({ id: "plant_1" }),
    },
    userRole: {
      replaceMembershipRoles: async (membershipId: string) => {
        roleMembershipId = membershipId;
        return [];
      },
    },
    userPlantScope: {
      replaceMembershipScope: async (membershipId: string) => {
        plantMembershipId = membershipId;
        return [];
      },
    },
    auditLog: {
      append: async () => undefined as never,
    },
    member: {
      getById: async (membershipId: string) => makeMemberDetail({
        membershipId,
        status: "active",
        acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
      }),
    },
  });

  const result = await caller.updateAccess({
    membershipId: "mem_target",
    roleIds: ["role_1"],
    plantAccessMode: "selected",
    plantIds: ["plant_1"],
  });

  assert.equal(result.membershipId, "mem_target");
  assert.equal(roleMembershipId, "mem_target");
  assert.equal(plantMembershipId, "mem_target");
});

test("member.updateStatus rejects invalid transitions", async () => {
  const caller = makeCaller({
    membership: {
      getById: async () => makeMembership({ status: "pending" }),
    },
  });

  await assert.rejects(
    () => caller.updateStatus({ membershipId: "mem_1", action: "reactivate" }),
    (error: unknown) =>
      error instanceof TRPCError
      && error.code === "BAD_REQUEST"
      && error.message.includes("Only suspended memberships can be reactivated."),
  );
});

test("member.updateStatus re-invites a revoked membership", async () => {
  let reinviteInvitedBy: string | null = null;

  const caller = makeCaller({
    membership: {
      getById: async () => makeMembership({
        id: "mem_revoked",
        status: "revoked",
        acceptedAt: new Date("2026-04-02T00:00:00.000Z"),
      }),
      reinvite: async (_membershipId: string, _tenantId: string, invitedBy: string | null) => {
        reinviteInvitedBy = invitedBy;
        return makeMembership({
          id: "mem_revoked",
          status: "pending",
          acceptedAt: null,
          invitedBy,
        });
      },
    },
    auditLog: {
      append: async () => undefined as never,
    },
    member: {
      getById: async () => makeMemberDetail({
        membershipId: "mem_revoked",
        status: "pending",
        acceptedAt: null,
      }),
    },
  });

  const result = await caller.updateStatus({
    membershipId: "mem_revoked",
    action: "reinvite",
  });

  assert.equal(reinviteInvitedBy, "usr_admin");
  assert.equal(result.status, "pending");
  assert.equal(result.acceptedAt, null);
});
