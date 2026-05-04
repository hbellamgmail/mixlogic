import assert from "node:assert/strict";
import test from "node:test";

import type { TenantRole, Ticket } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { ticketRouter } from "./ticket";

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: "tkt_1",
    tenantId: "tenant_1",
    ticketNumber: "1001",
    externalId: null,
    orderId: "ord_1",
    customerId: "cust_1",
    projectId: "job_1",
    plantId: "plant_1",
    truckId: null,
    driverId: null,
    mixId: "mix_1",
    plantMixId: null,
    loadNumber: 1,
    totalLoads: 1,
    status: "completed",
    billingStatus: "ready_to_bill",
    scheduledTime: new Date("2026-03-23T12:00:00Z"),
    assignedTime: null,
    batchStartTime: null,
    batchEndTime: null,
    waterAddedTime: null,
    departPlantTime: null,
    arriveAtSiteTime: null,
    startPourTime: null,
    endPourTime: null,
    departSiteTime: null,
    returnPlantTime: null,
    quantityYd: 10,
    quantityOrdered: 10,
    quantityBatched: null,
    quantityDischarged: 10,
    quantityReturned: null,
    fulfilledQuantityYd: 10,
    quantityUnit: "yd",
    cumulativeDelivered: null,
    actualWeights: null,
    targetWeights: null,
    waterTotal: null,
    waterWithheld: null,
    maxWaterAllowedAtSite: null,
    waterAddedAtSite: null,
    slump: null,
    airContent: null,
    concreteTemperature: null,
    ambientTemperature: null,
    unitWeight: null,
    timeLimitForDischarge: null,
    grossWeightLbs: null,
    tareWeightLbs: null,
    netWeightLbs: null,
    hmaTemperatureF: null,
    acContentPct: null,
    returnReason: null,
    returnNotes: null,
    returnDisposition: null,
    outcomeType: null,
    responsibility: null,
    outcomeAt: null,
    outcomeReason: null,
    outcomeNotes: null,
    outcomeBy: null,
    voidedAt: null,
    voidedBy: null,
    voidReason: null,
    customerSignature: null,
    signedByName: null,
    signedAt: null,
    waitTimeMin: null,
    shortLoadFee: null,
    waitTimeFee: null,
    overtimeSurcharge: null,
    isShortLoad: false,
    isOvertime: false,
    dischargeTimeExceeded: false,
    createdBy: "manual",
    copilotConfidence: null,
    copilotReasoning: null,
    dispatcherOverride: false,
    overrideDetails: null,
    predictedEtaToSite: null,
    predictedDrumTime: null,
    predictedWaitAtSite: null,
    predictedRoundTrip: null,
    notes: null,
    createdAt: new Date("2026-03-23T11:00:00Z"),
    updatedAt: new Date("2026-03-23T11:00:00Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeContext(args?: {
  role?: TenantRole;
  ticket?: Ticket | null;
  orderOverrides?: Record<string, unknown>;
  dispatcherTickets?: Ticket[];
}) {
  let currentTicket = args?.ticket ?? makeTicket();
  let currentOrder = {
    id: "ord_1",
    status: "in_progress",
    quantityDelivered: currentTicket?.fulfilledQuantityYd ?? 0,
    quantityOrdered: 10,
    ...args?.orderOverrides,
  };
  const published: string[][] = [];
  const truckUpdates: Record<string, unknown>[] = [];
  const dispatcherDateRangeCalls: { startDate: string; endDate: string }[] = [];
  const dispatcherTickets = args?.dispatcherTickets ?? (currentTicket ? [currentTicket] : []);

  const repositories = {
    dispatcher: {
      listTodayTickets: async () => dispatcherTickets,
      listTicketsByDateRange: async (_tenantId: string, startDate: string, endDate: string) => {
        dispatcherDateRangeCalls.push({ startDate, endDate });
        return dispatcherTickets;
      },
      getTicketById: async (_tenantId: string, ticketId: string) =>
        dispatcherTickets.find((ticket) => ticket.id === ticketId) ?? currentTicket,
    },
    ticket: {
      getById: async () => currentTicket,
      update: async (_ticketId: string, _tenantId: string, input: Record<string, unknown>) => {
        currentTicket = { ...currentTicket, ...input } as Ticket;
        return currentTicket;
      },
      listByOrder: async () => (currentTicket ? [currentTicket] : []),
      softDelete: async () => true,
    },
    order: {
      getById: async () => currentOrder,
      update: async (_orderId: string, _tenantId: string, input: Record<string, unknown>) => {
        currentOrder = { ...currentOrder, ...input };
        return currentOrder;
      },
    },
    truck: {
      getById: async () => null,
      updateLiveStatus: async (_truckId: string, _tenantId: string, input: Record<string, unknown>) => {
        truckUpdates.push(input);
        return input;
      },
    },
  } as unknown as Context["repositories"];

  const ctx = {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: args?.role ?? "dispatcher" } as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    session: {
      userId: "usr_1",
      membershipId: "mem_1",
      tenantId: "tenant_1",
      email: "test@test.dev",
      name: "Test User",
      roles: [],
      plantScope: "all",
      effectivePermissions: (args?.role ?? "dispatcher") === "admin"
        ? {
            dispatch: ["read", "write", "approve", "delete"],
            billing: ["read", "write", "approve"],
            fleet: ["read", "write"],
            drivers: ["read", "write"],
            orders: ["read", "write"],
            customers: ["read", "write"],
            plant_ops: ["read", "write"],
            settings: ["read", "write", "delete"],
          }
        : {
            dispatch: ["read", "write", "approve", "delete"],
            fleet: ["read", "write"],
            drivers: ["read", "write"],
            orders: ["read", "write"],
            customers: ["read"],
            plant_ops: ["read"],
          },
    },
    publish: (resources: string[]) => {
      published.push(resources);
    },
  } satisfies Context;

  return {
    ctx,
    published,
    truckUpdates,
    dispatcherDateRangeCalls,
    getTicket: () => currentTicket,
    getOrder: () => currentOrder,
  };
}

test("ticket.listByDateRange forwards valid ranges to the dispatcher repository", async () => {
  const rangeTicket = makeTicket({
    id: "tkt_range",
    ticketNumber: "2001",
    scheduledTime: new Date("2026-03-15T15:00:00Z"),
  });
  const { ctx, dispatcherDateRangeCalls } = makeContext({
    dispatcherTickets: [rangeTicket],
  });
  const caller = ticketRouter.createCaller(ctx);

  const result = await caller.listByDateRange({
    startDate: "2026-03-01",
    endDate: "2026-03-31",
  });

  assert.equal(result.length, 1);
  assert.equal(result[0]?.id, "tkt_range");
  assert.deepEqual(dispatcherDateRangeCalls, [{ startDate: "2026-03-01", endDate: "2026-03-31" }]);
});

test("ticket.listByDateRange rejects reversed dates", async () => {
  const { ctx } = makeContext();
  const caller = ticketRouter.createCaller(ctx);

  await assert.rejects(
    () => caller.listByDateRange({ startDate: "2026-03-31", endDate: "2026-03-01" }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "BAD_REQUEST" &&
      error.message === "startDate must be on or before endDate.",
  );
});

test("ticket.listByDateRange rejects spans longer than 31 days", async () => {
  const { ctx } = makeContext();
  const caller = ticketRouter.createCaller(ctx);

  await assert.rejects(
    () => caller.listByDateRange({ startDate: "2026-03-01", endDate: "2026-04-01" }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "BAD_REQUEST" &&
      error.message === "Ticket date ranges cannot exceed 31 days.",
  );
});

test("ticket.void forbids dispatcher role", async () => {
  const { ctx } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "assigned", outcomeType: "cancelled", fulfilledQuantityYd: 0 }),
  });
  const caller = ticketRouter.createCaller(ctx);

  await assert.rejects(
    () => caller.void({ ticketId: "tkt_1", reason: "Billing test" }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "FORBIDDEN",
  );
});

test("ticket.void allows admin on terminal tickets and removes fulfillment from the order", async () => {
  const { ctx, getOrder } = makeContext({
    role: "admin",
    ticket: makeTicket({ status: "completed", fulfilledQuantityYd: 10 }),
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.void({ ticketId: "tkt_1", reason: "Billing test" });

  assert.ok(updated);
  assert.equal(updated.billingStatus, "not_billable");
  assert.ok(updated.voidedAt instanceof Date);
  assert.equal(updated.voidReason, "Billing test");
  assert.equal(getOrder().quantityDelivered, 0);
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

test("ticket.cancel zeros fulfilled quantity and recalculates the order", async () => {
  const { ctx, getOrder } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "scheduled", fulfilledQuantityYd: 10 }),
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
  assert.equal(updated.fulfilledQuantityYd, 0);
  assert.equal(getOrder().quantityDelivered, 0);
});

test("ticket.markReturned defaults credited quantity to discharged quantity", async () => {
  const { ctx, getOrder, getTicket } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({
      status: "loaded",
      quantityYd: 10,
      quantityDischarged: 4,
      fulfilledQuantityYd: null,
    }),
    orderOverrides: { quantityDelivered: 0, quantityOrdered: 10 },
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.markReturned({
    ticketId: "tkt_1",
    reason: "site_not_ready",
    responsibility: "customer",
    notes: "Truck turned around after partial unload",
  });

  assert.ok(updated);
  assert.equal(updated.outcomeType, "returned");
  assert.equal(updated.returnReason, "site_not_ready");
  assert.equal(updated.fulfilledQuantityYd, 4);
  assert.equal(getTicket()?.cumulativeDelivered, 4);
  assert.equal(getOrder().quantityDelivered, 4);
});

test("ticket.markRejected requires dispatcher-entered credited quantity and recalculates the order", async () => {
  const { ctx, getOrder, getTicket } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({
      status: "completed",
      quantityYd: 10,
      quantityDischarged: 8,
      fulfilledQuantityYd: 8,
    }),
    orderOverrides: { quantityDelivered: 8, quantityOrdered: 10 },
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.markRejected({
    ticketId: "tkt_1",
    reason: "wrong_mix",
    responsibility: "producer",
    fulfilledQuantityYd: 0,
    notes: "Full replacement required",
  });

  assert.ok(updated);
  assert.equal(updated.outcomeType, "rejected");
  assert.equal(updated.responsibility, "producer");
  assert.equal(updated.outcomeReason, "wrong_mix");
  assert.equal(updated.fulfilledQuantityYd, 0);
  assert.equal(getTicket()?.cumulativeDelivered, 0);
  assert.equal(getOrder().quantityDelivered, 0);
});

test("ticket.transition to completed credits fulfilled quantity from discharge quantity", async () => {
  const { ctx, getOrder } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({
      status: "returning",
      quantityYd: 10,
      quantityDischarged: 6,
      fulfilledQuantityYd: null,
      billingStatus: "unbilled",
    }),
    orderOverrides: { quantityDelivered: 0, quantityOrdered: 10, status: "in_progress" },
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.transition({
    ticketId: "tkt_1",
    toStatus: "completed",
  });

  assert.ok(updated);
  assert.equal(updated.status, "completed");
  assert.equal(updated.quantityDischarged, 6);
  assert.equal(updated.fulfilledQuantityYd, 6);
  assert.equal(updated.billingStatus, "ready_to_bill");
  assert.equal(getOrder().quantityDelivered, 6);
});
