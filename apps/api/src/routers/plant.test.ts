import assert from "node:assert/strict";
import test from "node:test";

import type { UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { plantRouter } from "./plant";

function makeSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: { plant_ops: ["read", "write", "delete"] },
    ...overrides,
  };
}

function makeContext(overrides?: {
  session?: UserSession;
  homedTrucks?: unknown[];
  homedWorkers?: unknown[];
  onSoftDelete?: () => void;
}): Context {
  const repositories = {
    truck: { listByPlant: async () => overrides?.homedTrucks ?? [] },
    worker: { listByPlant: async () => overrides?.homedWorkers ?? [] },
    plant: {
      softDelete: async () => {
        overrides?.onSoftDelete?.();
        return true;
      },
    },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "plant_manager" } as unknown as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session: overrides?.session ?? makeSession(),
    publish: () => undefined,
  } as Context;
}

test("plant.delete requires the delete action — write-only is forbidden", async () => {
  let deleted = false;
  const caller = plantRouter.createCaller(makeContext({
    session: makeSession({ effectivePermissions: { plant_ops: ["read", "write"] } }),
    onSoftDelete: () => { deleted = true; },
  }));
  await assert.rejects(
    () => caller.delete({ plantId: "plt_1" }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(deleted, false);
});

test("plant.delete is blocked when trucks or workers still call it home", async () => {
  let deleted = false;
  const caller = plantRouter.createCaller(makeContext({
    homedTrucks: [{ id: "trk_1" }],
    onSoftDelete: () => { deleted = true; },
  }));
  await assert.rejects(
    () => caller.delete({ plantId: "plt_1" }),
    (e: unknown) => e instanceof TRPCError && e.code === "CONFLICT",
  );
  assert.equal(deleted, false);
});

test("plant.delete succeeds when no trucks or workers reference it", async () => {
  const caller = plantRouter.createCaller(makeContext());
  assert.deepEqual(await caller.delete({ plantId: "plt_1" }), { success: true });
});
