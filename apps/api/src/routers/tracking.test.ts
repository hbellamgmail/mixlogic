import assert from "node:assert/strict";
import test from "node:test";

import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { trackingRouter } from "./tracking";

function makeContext(): Context {
  const state = {
    getTicketTracking: (code: string) =>
      code === "TRK-1" ? { ticketId: "tkt_1", status: "en_route" } : undefined,
  } as unknown as Context["state"];

  return {
    env: { WS_PATH: "/ws" } as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: undefined,
    membership: undefined,
    clients: {} as Context["clients"],
    repositories: {} as Context["repositories"],
    state,
    session: undefined,
    publish: () => undefined,
  } as unknown as Context;
}

test("tracking.getTicketTracking returns the snapshot plus wsPath for a known code", async () => {
  const caller = trackingRouter.createCaller(makeContext());
  const result = await caller.getTicketTracking({ trackingCode: "TRK-1" });
  assert.equal((result as { ticketId: string }).ticketId, "tkt_1");
  assert.equal((result as { wsPath: string }).wsPath, "/ws");
});

test("tracking.getTicketTracking returns NOT_FOUND for an unknown code", async () => {
  const caller = trackingRouter.createCaller(makeContext());
  await assert.rejects(
    () => caller.getTicketTracking({ trackingCode: "missing" }),
    (e: unknown) => e instanceof TRPCError && e.code === "NOT_FOUND",
  );
});
