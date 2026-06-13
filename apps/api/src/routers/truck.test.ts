import assert from "node:assert/strict";
import test from "node:test";

import type { UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { truckRouter } from "./truck";

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: { fleet: ["read", "write", "delete"] },
    ...overrides,
  };
}

function makeContext(overrides?: {
  session?: UserSession;
  onSoftDelete?: () => void;
  onCreate?: () => void;
}): Context {
  const repositories = {
    truck: {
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

test("truck.delete requires the delete action — write-only is forbidden", async () => {
  let deleted = false;
  const caller = truckRouter.createCaller(makeContext({
    session: makeSession({ effectivePermissions: { fleet: ["read", "write"] } }),
    onSoftDelete: () => { deleted = true; },
  }));
  await assert.rejects(
    () => caller.delete({ truckId: "trk_1" }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(deleted, false);
});

test("truck.create rejects a home plant outside the user's plant scope", async () => {
  let created = false;
  const caller = truckRouter.createCaller(makeContext({
    session: makeSession({ plantScope: ["plt_a"] }),
    onCreate: () => { created = true; },
  }));
  await assert.rejects(
    () => caller.create({
      name: "Truck 1",
      truckNumber: "T-1",
      status: "idle",
      truckType: "rear_discharge",
      drumCapacityYd: 10,
      homePlantId: "plt_b",
    }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(created, false);
});
