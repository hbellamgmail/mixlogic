import assert from "node:assert/strict";
import test from "node:test";

import type { UserSession } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { orderRouter } from "./order";

function makeSession(orders: string[]): UserSession {
  return {
    userId: "usr_1",
    membershipId: "mem_1",
    tenantId: "tenant_1",
    email: "test@test.dev",
    name: "Test User",
    roles: [],
    plantScope: "all",
    effectivePermissions: { orders: orders as never },
  };
}

function makeContext(session: UserSession, onSoftDelete?: () => void): Context {
  const repositories = {
    order: {
      softDelete: async () => {
        onSoftDelete?.();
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
    membership: { role: "admin" } as unknown as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session,
    publish: () => undefined,
  } as Context;
}

test("order.delete requires the delete action — write-only is forbidden", async () => {
  let deleted = false;
  const caller = orderRouter.createCaller(
    makeContext(makeSession(["read", "write"]), () => { deleted = true; }),
  );
  await assert.rejects(
    () => caller.delete({ orderId: "ord_1" }),
    (e: unknown) => e instanceof TRPCError && e.code === "FORBIDDEN",
  );
  assert.equal(deleted, false);
});

test("order.delete succeeds with the delete action", async () => {
  const caller = orderRouter.createCaller(makeContext(makeSession(["read", "write", "delete"])));
  assert.deepEqual(await caller.delete({ orderId: "ord_1" }), { success: true });
});
