import assert from "node:assert/strict";
import test from "node:test";

import type { UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { workerRouter } from "./worker";

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: { drivers: ["read", "write", "delete"] },
    ...overrides,
  };
}

function makeContext(overrides?: {
  session?: UserSession;
  onSoftDelete?: () => void;
  onCreate?: () => void;
}): Context {
  const repositories = {
    worker: {
      softDelete: async () => {
        overrides?.onSoftDelete?.();
        return true;
      },
      create: async () => {
        overrides?.onCreate?.();
        return {} as never;
      },
    },
    plant: {
      getById: async () => ({ id: "plt_a" }),
    },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "fleet_manager" } as unknown as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session: overrides?.session ?? makeSession(),
    publish: () => undefined,
  } as Context;
}

test("worker.delete requires the delete action — write-only is forbidden", async () => {
  let deleted = false;
  const caller = workerRouter.createCaller(makeContext({
    session: makeSession({ effectivePermissions: { drivers: ["read", "write"] } }),
    onSoftDelete: () => { deleted = true; },
  }));
  await assert.rejects(
    () => caller.delete({ workerId: "wkr_1" }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(deleted, false);
});

test("worker.delete succeeds when the session has the delete action", async () => {
  const caller = workerRouter.createCaller(makeContext());
  assert.deepEqual(await caller.delete({ workerId: "wkr_1" }), { success: true });
});

test("worker.create rejects a home plant outside the user's plant scope", async () => {
  let created = false;
  const caller = workerRouter.createCaller(makeContext({
    session: makeSession({ plantScope: ["plt_a"] }),
    onCreate: () => { created = true; },
  }));
  await assert.rejects(
    () => caller.create({
      firstName: "Jo",
      lastName: "Yard",
      workerType: "yard",
      status: "active",
      homePlantId: "plt_b",
    }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(created, false);
});
