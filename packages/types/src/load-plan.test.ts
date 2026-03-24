import assert from "node:assert/strict";
import test from "node:test";

import { computeLoadPlan } from "./load-plan";

const requestedTime = new Date("2026-03-23T12:00:00Z");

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

