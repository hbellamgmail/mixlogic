import assert from "node:assert/strict";
import test from "node:test";

import type { TenantRole, Ticket } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { ticketRouter } from "./ticket";

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: "tkt_1",
    orderId: "ord_1",
    truckId: null,
    status: "completed",
    billingStatus: "ready_to_bill",
    voidedAt: null,
    voidedBy: null,
    voidReason: null,
    outcomeType: null,
    responsibility: null,
    outcomeAt: null,
    outcomeReason: null,
    outcomeNotes: null,
    outcomeBy: null,
    returnReason: null,
    returnNotes: null,
    returnDisposition: null,
    quantityYd: 10,
    quantityDischarged: 10,
    ...overrides,
  } as Ticket;
}

function makeContext(args?: {
  role?: TenantRole;
  ticket?: Ticket | null;
}) {
  const ticket = args?.ticket ?? makeTicket();
  const published: string[][] = [];

  const repositories = {
    ticket: {
      getById: async () => ticket,
      update: async (_ticketId: string, _tenantId: string, input: Record<string, unknown>) =>
        ({ ...ticket, ...input }),
      listByOrder: async () => [ticket],
      softDelete: async () => true,
    },
    order: {
      getById: async () => ({
        id: "ord_1",
        status: "cancelled",
        quantityDelivered: 0,
        quantityOrdered: 10,
      }),
      update: async (_orderId: string, _tenantId: string, input: Record<string, unknown>) => input,
    },
  } as unknown as Context["repositories"];

  const ctx = {
    env: {} as Context["env"],
    tenantId: "tenant_1",
    user: { id: "usr_1" } as Context["user"],
    membership: { role: args?.role ?? "dispatcher" } as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    publish: (resources: string[]) => {
      published.push(resources);
    },
  } satisfies Context;

  return { ctx, published };
}

test("ticket.void forbids dispatcher role", async () => {
  const { ctx } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "assigned", outcomeType: "cancelled" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  await assert.rejects(
    () => caller.void({ ticketId: "tkt_1", reason: "Billing test" }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "FORBIDDEN",
  );
});

test("ticket.void allows admin on terminal tickets", async () => {
  const { ctx } = makeContext({
    role: "admin",
    ticket: makeTicket({ status: "assigned", outcomeType: "cancelled" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.void({ ticketId: "tkt_1", reason: "Billing test" });

  assert.ok(updated);
  assert.equal(updated.billingStatus, "not_billable");
  assert.ok(updated.voidedAt instanceof Date);
  assert.equal(updated.voidReason, "Billing test");
});

test("ticket.updateBillingStatus forbids dispatcher role", async () => {
  const { ctx } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ billingStatus: "ready_to_bill" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  await assert.rejects(
    () => caller.updateBillingStatus({ ticketId: "tkt_1", billingStatus: "billed" }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "FORBIDDEN",
  );
});

test("ticket.updateBillingStatus allows admin and publishes ticket invalidation", async () => {
  const { ctx, published } = makeContext({
    role: "admin",
    ticket: makeTicket({ billingStatus: "ready_to_bill" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.updateBillingStatus({ ticketId: "tkt_1", billingStatus: "billed" });

  assert.equal(updated?.billingStatus, "billed");
  assert.deepEqual(published, [["tickets"]]);
});

test("ticket.cancel writes only v1 outcome fields", async () => {
  const { ctx } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "scheduled" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.cancel({
    ticketId: "tkt_1",
    reason: "dispatcher_decision",
    notes: "Paused before material commitment",
  });

  assert.ok(updated);
  assert.equal(updated.outcomeType, "cancelled");
  assert.equal(updated.responsibility, "none");
  assert.equal(updated.outcomeReason, "dispatcher_decision");
});

test("ticket.markReturned writes v1 fields without legacy reject backfill", async () => {
  const { ctx } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "loaded" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.markReturned({
    ticketId: "tkt_1",
    reason: "site_not_ready",
    responsibility: "customer",
    notes: "Truck turned around before discharge",
  });

  assert.ok(updated);
  assert.equal(updated.outcomeType, "returned");
  assert.equal(updated.responsibility, "customer");
  assert.equal(updated.returnReason, "site_not_ready");
});

test("ticket.markRejected writes v1 fields without legacy reject columns", async () => {
  const { ctx } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "at_site" }),
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.markRejected({
    ticketId: "tkt_1",
    reason: "wrong_mix",
    responsibility: "producer",
    notes: "Site refused the load",
  });

  assert.ok(updated);
  assert.equal(updated.outcomeType, "rejected");
  assert.equal(updated.responsibility, "producer");
  assert.equal(updated.outcomeReason, "wrong_mix");
});
