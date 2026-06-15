import assert from "node:assert/strict";
import test from "node:test";

import type { UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { roleRouter } from "./role";

function makeSession(settings: string[]): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: { settings: settings as never },
  };
}

function makeContext(session: UserSession, onSoftDelete?: () => void): Context {
  const repositories = {
    role: {
      softDelete: async () => {
        onSoftDelete?.();
        return true;
      },
      create: async () => ({ id: "role_new" }),
    },
    userRole: {
      listByRole: async () => [],
      unassign: async () => undefined,
    },
    auditLog: {
      append: async () => undefined,
    },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "admin" } as unknown as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session,
    publish: () => undefined,
  } as Context;
}

test("role.delete requires the delete action — write-only is forbidden", async () => {
  let deleted = false;
  const caller = roleRouter.createCaller(
    makeContext(makeSession(["read", "write"]), () => { deleted = true; }),
  );
  await assert.rejects(
    () => caller.delete({ roleId: "role_1" }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(deleted, false);
});

test("role.delete succeeds with the delete action", async () => {
  const caller = roleRouter.createCaller(makeContext(makeSession(["read", "write", "delete"])));
  assert.deepEqual(await caller.delete({ roleId: "role_1" }), { success: true });
});

test("role.create rejects granting permissions the creator lacks (no privilege escalation)", async () => {
  // Session can write settings but has no billing access — so it can't mint a
  // role that grants billing.
  const caller = roleRouter.createCaller(makeContext(makeSession(["read", "write"])));
  await assert.rejects(
    () => caller.create({ slug: "rogue", name: "Rogue", permissions: { billing: ["read"] } }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
});
