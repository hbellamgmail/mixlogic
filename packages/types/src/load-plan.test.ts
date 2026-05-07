import assert from "node:assert/strict";
import test from "node:test";

import { computeLoadPlan } from "./load-plan";

const requestedTime = new Date("2026-03-23T12:00:00Z");

test("plans each primary mix line separately in group order", () => {
  const plan = computeLoadPlan(
    {
      quantityOrdered: 30,
      fulfilledQuantity: 0,
      loadSize: 10,
      loadSpacingMin: 15,
      requestedTime,
      primaryLines: [
        {
          primaryOrderLineId: "orl_mix_a",
          mixId: "mix_a",
          mixLabel: "4K-AIR-01",
          quantityOrdered: 15,
          fulfilledQuantity: 0,
          sortOrder: 1,
        },
        {
          primaryOrderLineId: "orl_mix_b",
          mixId: "mix_b",
          mixLabel: "3K-STD",
          quantityOrdered: 15,
          fulfilledQuantity: 0,
          sortOrder: 2,
        },
      ],
    },
    [],
  );

  assert.equal(plan.totalLoads, 4);
  assert.deepEqual(
    plan.loads.map((load) => ({
      loadNumber: load.loadNumber,
      displayLabel: load.displayLabel,
      primaryOrderLineId: load.primaryOrderLineId,
      lineDisplayLabel: load.lineDisplayLabel,
      quantityYd: load.quantityYd,
      plannedArriveTime: load.plannedArriveTime.toISOString(),
    })),
    [
      {
        loadNumber: 1,
        displayLabel: "1/4",
        primaryOrderLineId: "orl_mix_a",
        lineDisplayLabel: "1/2",
        quantityYd: 10,
        plannedArriveTime: "2026-03-23T12:00:00.000Z",
      },
      {
        loadNumber: 2,
        displayLabel: "2/4",
        primaryOrderLineId: "orl_mix_a",
        lineDisplayLabel: "2/2",
        quantityYd: 5,
        plannedArriveTime: "2026-03-23T12:15:00.000Z",
      },
      {
        loadNumber: 3,
        displayLabel: "3/4",
        primaryOrderLineId: "orl_mix_b",
        lineDisplayLabel: "1/2",
        quantityYd: 10,
        plannedArriveTime: "2026-03-23T12:30:00.000Z",
      },
      {
        loadNumber: 4,
        displayLabel: "4/4",
        primaryOrderLineId: "orl_mix_b",
        lineDisplayLabel: "2/2",
        quantityYd: 5,
        plannedArriveTime: "2026-03-23T12:45:00.000Z",
      },
    ],
  );
});

test("matches existing tickets to primary order line lineage", () => {
  const plan = computeLoadPlan(
    {
      quantityOrdered: 30,
      fulfilledQuantity: 0,
      loadSize: 10,
      loadSpacingMin: 15,
      requestedTime,
      primaryLines: [
        {
          primaryOrderLineId: "orl_mix_a",
          mixId: "mix_a",
          mixLabel: "4K-AIR-01",
          quantityOrdered: 15,
          fulfilledQuantity: 0,
          sortOrder: 1,
        },
        {
          primaryOrderLineId: "orl_mix_b",
          mixId: "mix_b",
          mixLabel: "3K-STD",
          quantityOrdered: 15,
          fulfilledQuantity: 0,
          sortOrder: 2,
        },
      ],
    },
    [
      {
        id: "t1",
        ticketNumber: "1001",
        loadNumber: 3,
        primaryOrderLineId: "orl_mix_b",
        status: "assigned",
        quantityYd: 10,
        outcomeType: null,
        voidedAt: null,
      },
    ],
  );

  assert.equal(plan.loads[2]?.ticketId, "t1");
  assert.equal(plan.loads[2]?.primaryOrderLineId, "orl_mix_b");
  assert.equal(plan.loads[2]?.status, "dispatched");
  assert.equal(plan.loads[0]?.ticketId, null);
});

test("cancelled multi-mix loads add replacements for the same primary line", () => {
  const plan = computeLoadPlan(
    {
      quantityOrdered: 30,
      fulfilledQuantity: 0,
      loadSize: 10,
      loadSpacingMin: 15,
      requestedTime,
      primaryLines: [
        {
          primaryOrderLineId: "orl_mix_a",
          mixId: "mix_a",
          mixLabel: "4K-AIR-01",
          quantityOrdered: 15,
          fulfilledQuantity: 0,
          sortOrder: 1,
        },
        {
          primaryOrderLineId: "orl_mix_b",
          mixId: "mix_b",
          mixLabel: "3K-STD",
          quantityOrdered: 15,
          fulfilledQuantity: 0,
          sortOrder: 2,
        },
      ],
    },
    [
      {
        id: "t1",
        ticketNumber: "1001",
        loadNumber: 1,
        primaryOrderLineId: "orl_mix_a",
        status: "assigned",
        quantityYd: 10,
        outcomeType: "cancelled",
        voidedAt: null,
      },
    ],
  );

  assert.equal(plan.loads[0]?.status, "cancelled");
  assert.equal(plan.loads[4]?.displayLabel, "R1");
  assert.equal(plan.loads[4]?.primaryOrderLineId, "orl_mix_a");
  assert.equal(plan.loads[4]?.lineDisplayLabel, "R1");
  assert.equal(plan.loads[4]?.quantityYd, 10);
});

test("adds replacement rows when fulfilled quantity is short after all base load numbers are consumed", () => {
  const plan = computeLoadPlan(
    {
      quantityOrdered: 50,
      fulfilledQuantity: 40,
      loadSize: 10,
      loadSpacingMin: 15,
      requestedTime,
    },
    [
      { id: "t1", ticketNumber: "1001", loadNumber: 1, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t2", ticketNumber: "1002", loadNumber: 2, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t3", ticketNumber: "1003", loadNumber: 3, status: "completed", quantityYd: 10, outcomeType: "rejected", voidedAt: null },
      { id: "t4", ticketNumber: "1004", loadNumber: 4, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t5", ticketNumber: "1005", loadNumber: 5, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
    ],
  );

  assert.equal(plan.totalLoads, 5);
  assert.equal(plan.loads.length, 6);
  assert.equal(plan.loads[5]?.displayLabel, "R1");
  assert.equal(plan.loads[5]?.isReplacement, true);
  assert.equal(plan.loads[5]?.status, "planned");
  assert.equal(plan.loads[5]?.quantityYd, 10);
});

test("cancelled base loads stay historical and still produce a replacement row instead of slot reuse", () => {
  const plan = computeLoadPlan(
    {
      quantityOrdered: 50,
      fulfilledQuantity: 20,
      loadSize: 10,
      loadSpacingMin: 15,
      requestedTime,
    },
    [
      { id: "t1", ticketNumber: "1001", loadNumber: 1, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t2", ticketNumber: "1002", loadNumber: 2, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t3", ticketNumber: "1003", loadNumber: 3, status: "assigned", quantityYd: 10, outcomeType: "cancelled", voidedAt: null },
    ],
  );

  assert.equal(plan.loads[2]?.status, "cancelled");
  assert.equal(plan.loads[2]?.cancelledTicketId, "t3");
  assert.equal(plan.loads[5]?.displayLabel, "R1");
  assert.equal(plan.loads[5]?.isReplacement, true);
});

test("pipeline quantity coverage suppresses unnecessary replacement rows", () => {
  const plan = computeLoadPlan(
    {
      quantityOrdered: 50,
      fulfilledQuantity: 20,
      loadSize: 10,
      loadSpacingMin: 15,
      requestedTime,
    },
    [
      { id: "t1", ticketNumber: "1001", loadNumber: 1, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t2", ticketNumber: "1002", loadNumber: 2, status: "completed", quantityYd: 10, outcomeType: null, voidedAt: null },
      { id: "t3", ticketNumber: "1003", loadNumber: 3, status: "in_transit", quantityYd: 10, outcomeType: null, voidedAt: null },
    ],
  );

  assert.equal(plan.loads.length, 5);
  assert.equal(plan.loads[2]?.status, "in_progress");
  assert.equal(plan.remainingCount, 2);
});
