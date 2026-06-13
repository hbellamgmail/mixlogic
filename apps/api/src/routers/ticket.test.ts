import assert from "node:assert/strict";
import test from "node:test";

import type { Extra, OrderLine, TenantRole, Ticket, TicketLine } from "@dcop/types";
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

function makeOrderLine(overrides: Partial<OrderLine> = {}): OrderLine {
  return {
    id: "orl_primary",
    tenantId: "tenant_1",
    orderId: "ord_1",
    lineNo: 1,
    lineType: "primary",
    productId: "mix_1",
    projectLineId: "pl_mix_1",
    orderQty: 10,
    unit: "yd",
    unitPrice: 125,
    deliveredQty: 0,
    status: "active",
    parentOrderLineId: null,
    notes: null,
    createdAt: new Date("2026-03-23T11:00:00Z"),
    updatedAt: new Date("2026-03-23T11:00:00Z"),
    deletedAt: null,
    createdBy: null,
    ...overrides,
  };
}

function makeTicketLine(overrides: Partial<TicketLine> = {}): TicketLine {
  return {
    id: "tln_1",
    tenantId: "tenant_1",
    ticketId: "tkt_1",
    lineNo: 1,
    lineType: "primary",
    orderLineId: "orl_primary",
    projectLineId: "pl_mix_1",
    productId: "mix_1",
    productCodeSnapshot: "MIX",
    productNameSnapshot: "Primary Mix",
    plannedQty: 10,
    shippedQty: null,
    dischargedQty: null,
    returnedQty: null,
    billableQty: null,
    dosage: null,
    dosageUom: null,
    unit: "yd",
    unitPrice: 125,
    amount: null,
    source: "order_line",
    waived: false,
    notes: null,
    createdAt: new Date("2026-03-23T11:00:00Z"),
    updatedAt: new Date("2026-03-23T11:00:00Z"),
    deletedAt: null,
    ...overrides,
  };
}

function makeExtra(overrides: Partial<Extra> = {}): Extra {
  return {
    id: "ext_1",
    tenantId: "tenant_1",
    externalId: null,
    code: "EXT",
    name: "Environmental Fee",
    extraType: "fee",
    scope: "load",
    status: "active",
    calcMethod: "flat",
    calcRate: 12,
    calcThreshold: null,
    trigger: "manual",
    appliesOnDays: null,
    appliesAfterHour: null,
    appliesBeforeHour: null,
    waivable: true,
    sortOrder: 0,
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
  orderLines?: OrderLine[];
  ticketLines?: TicketLine[];
  extras?: Extra[];
}) {
  let currentTicket = args?.ticket ?? makeTicket();
  let currentOrder = {
    id: "ord_1",
    status: "in_progress",
    orderType: "standard",
    deliveryDate: "2099-01-01",
    heldAt: null,
    releasedAt: null,
    plantId: "plant_1",
    projectId: "job_1",
    customerId: "cust_1",
    quantityDelivered: currentTicket?.fulfilledQuantityYd ?? 0,
    quantityOrdered: 10,
    quantityUnit: "yd",
    ...args?.orderOverrides,
  };
  const published: string[][] = [];
  const truckUpdates: Record<string, unknown>[] = [];
  const dispatcherDateRangeCalls: { startDate: string; endDate: string }[] = [];
  const dispatcherTickets = args?.dispatcherTickets ?? (currentTicket ? [currentTicket] : []);
  const orderLines = args?.orderLines ?? [makeOrderLine()];
  const createdLineEntries: unknown[] = [];
  const createdLineEntriesByTicket: unknown[][] = [];
  const createdTickets: Ticket[] = [];
  const ticketLines: TicketLine[] = [...(args?.ticketLines ?? [])];
  const extras = args?.extras ?? [];
  const listByTicketIdsCalls: string[][] = [];
  let sequenceValue = 1001;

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
      createWithLines: async (
        ticketId: string,
        tenantId: string,
        ticketNumber: string,
        input: Record<string, unknown>,
        lineEntries: { input: Record<string, unknown> }[],
      ) => {
        currentTicket = makeTicket({
          id: ticketId,
          tenantId,
          ticketNumber,
          orderId: input.orderId as string,
          customerId: input.customerId as string,
          projectId: (input.projectId as string | undefined) ?? null,
          plantId: input.plantId as string,
          truckId: (input.truckId as string | null | undefined) ?? null,
          driverId: (input.driverId as string | null | undefined) ?? null,
          mixId: input.mixId as string,
          loadNumber: input.loadNumber as number,
          totalLoads: input.totalLoads as number,
          quantityYd: input.quantityYd as number,
          quantityOrdered: input.quantityOrdered as number,
          quantityUnit: (input.quantityUnit as Ticket["quantityUnit"]) ?? "yd",
          scheduledTime: input.scheduledTime as Date,
          status: input.status as Ticket["status"],
          createdBy: (input.createdBy as Ticket["createdBy"]) ?? "manual",
          fulfilledQuantityYd: null,
          quantityDischarged: null,
          billingStatus: "unbilled",
        });
        createdLineEntries.splice(0, createdLineEntries.length, ...lineEntries.map((entry) => entry.input));
        createdLineEntriesByTicket.push(lineEntries.map((entry) => entry.input));
        createdTickets.push(currentTicket);
        ticketLines.splice(0, ticketLines.length, ...lineEntries.map((entry, index) =>
          makeTicketLine({
            id: `tln_${index + 1}`,
            ticketId,
            lineNo: index + 1,
            ...(entry.input as Partial<TicketLine>),
          }),
        ));
        return { ticket: currentTicket, lines: ticketLines };
      },
      update: async (_ticketId: string, _tenantId: string, input: Record<string, unknown>) => {
        currentTicket = { ...currentTicket, ...input } as Ticket;
        return currentTicket;
      },
      listByOrder: async () => (currentTicket ? [currentTicket] : []),
      softDelete: async () => true,
    },
    ticketLine: {
      listByTicket: async () => ticketLines,
      listByTicketIds: async (ticketIds: string[]) => {
        listByTicketIdsCalls.push(ticketIds);
        const ids = new Set(ticketIds);
        return ticketLines.filter((line) => ids.has(line.ticketId));
      },
      create: async (_id: string, ticketId: string, tenantId: string, input: Partial<TicketLine>) => {
        const line = makeTicketLine({
          id: _id,
          tenantId,
          ticketId,
          lineNo: ticketLines.length + 1,
          orderLineId: input.orderLineId ?? null,
          projectLineId: input.projectLineId ?? null,
          ...input,
        });
        ticketLines.push(line);
        return line;
      },
      update: async (lineId: string, _tenantId: string, input: Partial<TicketLine>) => {
        const line = ticketLines.find((item) => item.id === lineId);
        if (!line) return null;
        Object.assign(line, input);
        return line;
      },
      updatePrimaryQuantities: async (_ticketId: string, _tenantId: string, input: Partial<TicketLine>) => {
        const primary = ticketLines.find((line) => line.ticketId === _ticketId && line.lineType === "primary");
        if (!primary) return;
        if (input.shippedQty !== undefined) primary.shippedQty = input.shippedQty;
        if (input.dischargedQty !== undefined) primary.dischargedQty = input.dischargedQty;
        if (input.returnedQty !== undefined) primary.returnedQty = input.returnedQty;
        if (input.billableQty !== undefined) primary.billableQty = input.billableQty;
      },
      billableQtyByOrderLine: async () => {
        const totals: Record<string, number> = {};
        for (const line of ticketLines) {
          if (line.orderLineId && line.billableQty != null) {
            totals[line.orderLineId] = (totals[line.orderLineId] ?? 0) + line.billableQty;
          }
        }
        return totals;
      },
    },
    order: {
      getById: async () => currentOrder,
      update: async (_orderId: string, _tenantId: string, input: Record<string, unknown>) => {
        currentOrder = { ...currentOrder, ...input };
        return currentOrder;
      },
    },
    orderLine: {
      listByOrder: async () => orderLines,
      getById: async (lineId: string) => orderLines.find((line) => line.id === lineId) ?? null,
      setDeliveredQtysForOrder: async (_orderId: string, _tenantId: string, totals: Record<string, number>) => {
        for (const line of orderLines) {
          line.deliveredQty = totals[line.id] ?? 0;
        }
      },
    },
    customer: {
      getById: async () => ({ id: "cust_1" }),
    },
    plant: {
      getById: async () => ({ id: "plant_1" }),
      listByTenant: async () => [{ id: "plant_1" }],
    },
    project: {
      getById: async () => ({ id: "job_1", defaultPlantId: "plant_1" }),
    },
    projectLine: {
      getById: async (lineId: string) => ({ id: lineId }),
    },
    mix: {
      getById: async (mixId: string) => ({ id: mixId, code: "MIX", name: "Primary Mix" }),
    },
    additive: {
      getById: async (additiveId: string) => ({ id: additiveId, code: "ADD", name: "Calcium" }),
    },
    extra: {
      getById: async (extraId: string) =>
        extras.find((extra) => extra.id === extraId) ?? { id: extraId, code: "EXT", name: "Environmental Fee" },
      listByTenant: async () => extras,
    },
    tenant: {
      getById: async () => ({ timezone: "UTC" }),
    },
    worker: {
      getById: async () => ({ id: "drv_1" }),
    },
    scheduleAssignment: {
      listByDate: async () => [],
    },
    sequence: {
      nextVal: async () => sequenceValue++,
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
    listByTicketIdsCalls,
    createdLineEntries,
    createdLineEntriesByTicket,
    createdTickets,
    ticketLines,
    orderLines,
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

test("ticket.listLinesByTicketIds returns ticket lines for the requested tickets", async () => {
  const { ctx, listByTicketIdsCalls } = makeContext({
    ticketLines: [
      makeTicketLine({ id: "tln_1", ticketId: "tkt_1", lineNo: 1 }),
      makeTicketLine({ id: "tln_2", ticketId: "tkt_2", lineNo: 1, lineType: "extra", orderLineId: null }),
      makeTicketLine({ id: "tln_3", ticketId: "tkt_3", lineNo: 1 }),
    ],
  });
  const caller = ticketRouter.createCaller(ctx);

  const result = await caller.listLinesByTicketIds({ ticketIds: ["tkt_1", "tkt_2"] });

  assert.deepEqual(listByTicketIdsCalls, [["tkt_1", "tkt_2"]]);
  assert.deepEqual(result.map((line) => line.id), ["tln_1", "tln_2"]);
});

test("ticket.create creates a primary ticket line from the order line", async () => {
  const { ctx, createdLineEntries, getTicket } = makeContext({
    ticket: null,
    orderLines: [makeOrderLine()],
  });
  const caller = ticketRouter.createCaller(ctx);

  const created = await caller.create({
    orderId: "ord_1",
    customerId: "cust_1",
    projectId: "job_1",
    plantId: "plant_1",
    loadNumber: 1,
    totalLoads: 2,
    quantityYd: 8,
    quantityOrdered: 10,
    quantityUnit: "yd",
    scheduledTime: new Date("2099-01-01T12:00:00Z"),
    createdBy: "manual",
  });

  assert.equal(created?.id, getTicket()?.id);
  assert.equal(created?.mixId, "mix_1");
  assert.equal(created?.quantityYd, 8);
  assert.equal(createdLineEntries.length, 1);
  assert.deepEqual(createdLineEntries[0], {
    lineType: "primary",
    orderLineId: "orl_primary",
    projectLineId: "pl_mix_1",
    productId: "mix_1",
    productCodeSnapshot: "MIX",
    productNameSnapshot: "Primary Mix",
    plannedQty: 8,
    shippedQty: null,
    dischargedQty: null,
    returnedQty: null,
    billableQty: null,
    dosage: null,
    dosageUom: null,
    unit: "yd",
    unitPrice: 125,
    amount: null,
    source: "order_line",
    waived: false,
    notes: null,
  });
});

test("ticket.create inserts an auto-applied short-load extra line", async () => {
  const { ctx, createdLineEntries } = makeContext({
    ticket: null,
    orderLines: [makeOrderLine()],
    extras: [
      makeExtra({
        id: "ext_short",
        code: "SHORT",
        name: "Short Load Fee",
        extraType: "fee",
        calcMethod: "per_yd_under",
        calcRate: 25,
        calcThreshold: 4,
        trigger: "auto_quantity",
      }),
    ],
  });
  const caller = ticketRouter.createCaller(ctx);

  await caller.create({
    orderId: "ord_1",
    customerId: "cust_1",
    projectId: "job_1",
    plantId: "plant_1",
    loadNumber: 1,
    totalLoads: 1,
    quantityYd: 3,
    quantityOrdered: 10,
    quantityUnit: "yd",
    scheduledTime: new Date("2099-01-01T12:00:00Z"),
    createdBy: "manual",
  });

  const autoLine = createdLineEntries.find((entry) =>
    (entry as { productId?: string }).productId === "ext_short") as Record<string, unknown> | undefined;
  assert.ok(autoLine);
  assert.equal(autoLine.lineType, "extra");
  assert.equal(autoLine.orderLineId, null);
  assert.equal(autoLine.projectLineId, null);
  assert.equal(autoLine.source, "auto_applied");
  assert.equal(autoLine.plannedQty, 1);
  assert.equal(autoLine.billableQty, 1);
  assert.equal(autoLine.unitPrice, 25);
  assert.equal(autoLine.amount, 25);
});

test("ticket.create copies additive and extra order lines onto the ticket", async () => {
  const primary = makeOrderLine();
  const additive = makeOrderLine({
    id: "orl_add",
    lineNo: 2,
    lineType: "additive",
    productId: "add_1",
    projectLineId: "pl_add_1",
    unitPrice: 7,
    parentOrderLineId: primary.id,
  });
  const extra = makeOrderLine({
    id: "orl_extra",
    lineNo: 3,
    lineType: "extra",
    productId: "ext_1",
    projectLineId: "pl_extra_1",
    orderQty: 1,
    unit: "load",
    unitPrice: 25,
  });
  const { ctx, createdLineEntries } = makeContext({
    ticket: null,
    orderLines: [primary, additive, extra],
  });
  const caller = ticketRouter.createCaller(ctx);

  await caller.create({
    orderId: "ord_1",
    customerId: "cust_1",
    projectId: "job_1",
    plantId: "plant_1",
    loadNumber: 1,
    totalLoads: 1,
    quantityYd: 6,
    quantityOrdered: 10,
    quantityUnit: "yd",
    scheduledTime: new Date("2099-01-01T12:00:00Z"),
    createdBy: "manual",
  });

  assert.equal(createdLineEntries.length, 3);
  assert.equal((createdLineEntries[1] as Record<string, unknown>).lineType, "additive");
  assert.equal((createdLineEntries[1] as Record<string, unknown>).plannedQty, 6);
  assert.equal((createdLineEntries[2] as Record<string, unknown>).lineType, "extra");
  assert.equal((createdLineEntries[2] as Record<string, unknown>).projectLineId, "pl_extra_1");
  assert.equal((createdLineEntries[2] as Record<string, unknown>).plannedQty, 1);
});

test("ticket.create uses selected primaryOrderLineId for multi-mix orders", async () => {
  const primaryA = makeOrderLine({
    id: "orl_a",
    lineNo: 1,
    productId: "mix_1",
    projectLineId: "pl_mix_1",
  });
  const primaryB = makeOrderLine({
    id: "orl_b",
    lineNo: 2,
    productId: "mix_2",
    projectLineId: "pl_mix_2",
    unitPrice: 142,
  });
  const additiveB = makeOrderLine({
    id: "orl_add_b",
    lineNo: 3,
    lineType: "additive",
    productId: "add_1",
    projectLineId: "pl_add_1",
    unitPrice: 7,
    parentOrderLineId: primaryB.id,
  });
  const { ctx, createdLineEntries, getTicket } = makeContext({
    ticket: null,
    orderLines: [primaryA, primaryB, additiveB],
  });
  const caller = ticketRouter.createCaller(ctx);

  await caller.create({
    orderId: "ord_1",
    customerId: "cust_1",
    projectId: "job_1",
    plantId: "plant_1",
    primaryOrderLineId: "orl_b",
    loadNumber: 3,
    totalLoads: 4,
    quantityYd: 10,
    quantityOrdered: 30,
    quantityUnit: "yd",
    scheduledTime: new Date("2099-01-01T12:30:00Z"),
    createdBy: "manual",
  });

  assert.equal(getTicket()?.mixId, "mix_2");
  assert.equal((createdLineEntries[0] as Record<string, unknown>).orderLineId, "orl_b");
  assert.equal((createdLineEntries[0] as Record<string, unknown>).productId, "mix_2");
  assert.equal((createdLineEntries[1] as Record<string, unknown>).orderLineId, "orl_add_b");
  assert.equal((createdLineEntries[1] as Record<string, unknown>).plannedQty, 10);
});

test("ticket.queueAll creates multi-mix loads with selected primary order lines", async () => {
  const primaryA = makeOrderLine({
    id: "orl_a",
    lineNo: 1,
    productId: "mix_1",
    projectLineId: "pl_mix_1",
  });
  const primaryB = makeOrderLine({
    id: "orl_b",
    lineNo: 2,
    productId: "mix_2",
    projectLineId: "pl_mix_2",
    unitPrice: 142,
  });
  const { ctx, createdLineEntriesByTicket } = makeContext({
    ticket: null,
    orderOverrides: { status: "draft", quantityOrdered: 30, quantityDelivered: 0 },
    orderLines: [primaryA, primaryB],
  });
  const caller = ticketRouter.createCaller(ctx);

  const created = await caller.queueAll({
    orderId: "ord_1",
    loads: [
      {
        loadNumber: 1,
        totalLoads: 4,
        primaryOrderLineId: "orl_a",
        quantityYd: 10,
        scheduledTime: new Date("2099-01-01T12:00:00Z"),
      },
      {
        loadNumber: 3,
        totalLoads: 4,
        primaryOrderLineId: "orl_b",
        quantityYd: 10,
        scheduledTime: new Date("2099-01-01T12:30:00Z"),
      },
    ],
  });

  assert.equal(created.length, 2);
  assert.equal(created[0]?.mixId, "mix_1");
  assert.equal(created[0]?.loadNumber, 1);
  assert.equal(created[0]?.totalLoads, 4);
  assert.equal(created[1]?.mixId, "mix_2");
  assert.equal(created[1]?.loadNumber, 3);
  assert.equal(created[1]?.quantityYd, 10);
  assert.equal((createdLineEntriesByTicket[0]?.[0] as Record<string, unknown>).orderLineId, "orl_a");
  assert.equal((createdLineEntriesByTicket[1]?.[0] as Record<string, unknown>).orderLineId, "orl_b");
});

test("ticket.queueAll rejects ambiguous multi-primary loads without primaryOrderLineId", async () => {
  const { ctx } = makeContext({
    ticket: null,
    orderOverrides: { status: "draft", quantityOrdered: 30, quantityDelivered: 0 },
    orderLines: [
      makeOrderLine({ id: "orl_a", lineNo: 1, productId: "mix_1" }),
      makeOrderLine({ id: "orl_b", lineNo: 2, productId: "mix_2" }),
    ],
  });
  const caller = ticketRouter.createCaller(ctx);

  await assert.rejects(
    () => caller.queueAll({
      orderId: "ord_1",
      loads: [
        {
          loadNumber: 1,
          totalLoads: 4,
          quantityYd: 10,
          scheduledTime: new Date("2099-01-01T12:00:00Z"),
        },
      ],
    }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "BAD_REQUEST" &&
      error.message === "Order has multiple primary mix lines; select primaryOrderLineId before creating a ticket.",
  );
});

test("ticket.addLine allows auto-applied extra without order or project lineage", async () => {
  const { ctx } = makeContext();
  const caller = ticketRouter.createCaller(ctx);

  const line = await caller.addLine({
    ticketId: "tkt_1",
    line: {
      lineType: "extra",
      productId: "ext_1",
      productCodeSnapshot: "ENV",
      productNameSnapshot: "Environmental Fee",
      plannedQty: 1,
      billableQty: 1,
      unit: "each",
      unitPrice: 12,
      amount: 12,
      source: "auto_applied",
    },
  });

  assert.equal(line.lineType, "extra");
  assert.equal(line.source, "auto_applied");
  assert.equal(line.orderLineId, null);
  assert.equal(line.projectLineId, null);
});

test("ticket.update can update primary ticket-line shipment quantities", async () => {
  const { ctx, ticketLines } = makeContext({
    ticketLines: [makeTicketLine()],
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.update({
    ticketId: "tkt_1",
    quantityBatched: 9,
    quantityDischarged: 7,
    quantityReturned: 2,
  });

  assert.equal(updated?.quantityBatched, 9);
  assert.equal(ticketLines[0]?.shippedQty, 9);
  assert.equal(ticketLines[0]?.dischargedQty, 7);
  assert.equal(ticketLines[0]?.returnedQty, 2);
});

test("ticket.update inserts an auto-applied wait-time extra line", async () => {
  const { ctx, ticketLines } = makeContext({
    ticketLines: [makeTicketLine()],
    extras: [
      makeExtra({
        id: "ext_wait",
        code: "WAIT",
        name: "Wait Time",
        calcMethod: "per_minute",
        calcRate: 3,
        calcThreshold: 30,
        trigger: "auto_duration",
      }),
    ],
  });
  const caller = ticketRouter.createCaller(ctx);

  await caller.update({
    ticketId: "tkt_1",
    waitTimeMin: 45,
  });

  const waitLine = ticketLines.find((line) => line.productId === "ext_wait");
  assert.ok(waitLine);
  assert.equal(waitLine.lineType, "extra");
  assert.equal(waitLine.source, "auto_applied");
  assert.equal(waitLine.orderLineId, null);
  assert.equal(waitLine.projectLineId, null);
  assert.equal(waitLine.plannedQty, 15);
  assert.equal(waitLine.billableQty, 15);
  assert.equal(waitLine.unit, "min");
  assert.equal(waitLine.unitPrice, 3);
  assert.equal(waitLine.amount, 45);
});

test("ticket.update refreshes an existing auto-applied wait-time extra line", async () => {
  const { ctx, ticketLines } = makeContext({
    ticketLines: [
      makeTicketLine(),
      makeTicketLine({
        id: "tln_wait",
        lineNo: 2,
        lineType: "extra",
        orderLineId: null,
        projectLineId: null,
        productId: "ext_wait",
        source: "auto_applied",
        plannedQty: 15,
        billableQty: 15,
        unit: "min",
        unitPrice: 3,
        amount: 45,
      }),
    ],
    extras: [
      makeExtra({
        id: "ext_wait",
        code: "WAIT",
        name: "Wait Time",
        calcMethod: "per_minute",
        calcRate: 3,
        calcThreshold: 30,
        trigger: "auto_duration",
      }),
    ],
  });
  const caller = ticketRouter.createCaller(ctx);

  await caller.update({
    ticketId: "tkt_1",
    waitTimeMin: 25,
  });

  const waitLine = ticketLines.find((line) => line.id === "tln_wait");
  assert.ok(waitLine);
  assert.equal(waitLine.plannedQty, 0);
  assert.equal(waitLine.billableQty, 0);
  assert.equal(waitLine.amount, 0);
});

test("ticket.updateLine mirrors primary quantities to ticket compatibility fields", async () => {
  const { ctx, getTicket, ticketLines } = makeContext({
    ticket: makeTicket({
      quantityBatched: null,
      quantityDischarged: null,
      quantityReturned: null,
      fulfilledQuantityYd: null,
    }),
    ticketLines: [makeTicketLine({ billableQty: null })],
  });
  const caller = ticketRouter.createCaller(ctx);

  await caller.updateLine({
    lineId: "tln_1",
    changes: {
      shippedQty: 9,
      dischargedQty: 7,
      returnedQty: 2,
      billableQty: 5,
    },
  });

  assert.equal(ticketLines[0]?.shippedQty, 9);
  assert.equal(ticketLines[0]?.dischargedQty, 7);
  assert.equal(ticketLines[0]?.returnedQty, 2);
  assert.equal(ticketLines[0]?.billableQty, 5);
  assert.equal(getTicket()?.quantityBatched, 9);
  assert.equal(getTicket()?.quantityDischarged, 7);
  assert.equal(getTicket()?.quantityReturned, 2);
  assert.equal(getTicket()?.fulfilledQuantityYd, 5);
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
  const { ctx, getOrder, orderLines, ticketLines } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({ status: "scheduled", fulfilledQuantityYd: 10 }),
    ticketLines: [makeTicketLine({ billableQty: 10 })],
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
  assert.equal(ticketLines[0]?.billableQty, 0);
  assert.equal(getOrder().quantityDelivered, 0);
  assert.equal(orderLines[0]?.deliveredQty, 0);
});

test("ticket.markReturned defaults credited quantity to discharged quantity and syncs the primary line", async () => {
  const { ctx, getOrder, getTicket, ticketLines, orderLines } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({
      status: "loaded",
      quantityYd: 10,
      quantityDischarged: 4,
      fulfilledQuantityYd: null,
    }),
    ticketLines: [makeTicketLine({ billableQty: null })],
    orderOverrides: { quantityDelivered: 0, quantityOrdered: 10 },
  });
  const caller = ticketRouter.createCaller(ctx);

  const updated = await caller.markReturned({
    ticketId: "tkt_1",
    reason: "site_not_ready",
    returnDisposition: "reclaimed",
    responsibility: "customer",
    notes: "Truck turned around after partial unload",
  });

  assert.ok(updated);
  assert.equal(updated.outcomeType, "returned");
  assert.equal(updated.returnReason, "site_not_ready");
  assert.equal(updated.returnDisposition, "reclaimed");
  assert.equal(updated.fulfilledQuantityYd, 4);
  assert.equal(updated.quantityReturned, 6);
  assert.equal(ticketLines[0]?.billableQty, 4);
  assert.equal(ticketLines[0]?.returnedQty, 6);
  assert.equal(getTicket()?.cumulativeDelivered, 4);
  assert.equal(getOrder().quantityDelivered, 4);
  assert.equal(orderLines[0]?.deliveredQty, 4);
});

test("ticket.markRejected requires credited quantity and syncs the primary line", async () => {
  const { ctx, getOrder, getTicket, ticketLines, orderLines } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({
      status: "completed",
      quantityYd: 10,
      quantityDischarged: 8,
      fulfilledQuantityYd: 8,
    }),
    ticketLines: [makeTicketLine({ dischargedQty: 8, billableQty: 8 })],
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
  assert.equal(ticketLines[0]?.billableQty, 0);
  assert.equal(ticketLines[0]?.returnedQty, 8);
  assert.equal(getTicket()?.cumulativeDelivered, 0);
  assert.equal(getOrder().quantityDelivered, 0);
  assert.equal(orderLines[0]?.deliveredQty, 0);
});

test("ticket.transition to completed credits fulfilled quantity from discharge quantity", async () => {
  const { ctx, getOrder, orderLines, ticketLines } = makeContext({
    role: "dispatcher",
    ticket: makeTicket({
      status: "returning",
      quantityYd: 10,
      quantityDischarged: 6,
      fulfilledQuantityYd: null,
      billingStatus: "unbilled",
    }),
    ticketLines: [makeTicketLine({ billableQty: null })],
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
  assert.equal(ticketLines[0]?.dischargedQty, 6);
  assert.equal(ticketLines[0]?.billableQty, 6);
  assert.equal(getOrder().quantityDelivered, 6);
  assert.equal(orderLines[0]?.deliveredQty, 6);
});
