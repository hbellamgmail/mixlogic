import assert from "node:assert/strict";
import test from "node:test";

import {
  dedupeById,
  getDispatchToday,
  getDispatchOrderState,
  getDispatchPipelineSummary,
  getTicketLateMinutes,
  isTicketNeedingTruck,
  shouldIncludeFleetTruck,
} from "./dispatch-selectors";

test("dedupeById keeps the first instance of each entity id", () => {
  const result = dedupeById([
    { id: "tkt_1", status: "scheduled" },
    { id: "tkt_2", status: "assigned" },
    { id: "tkt_1", status: "scheduled" },
  ]);

  assert.deepEqual(result, [
    { id: "tkt_1", status: "scheduled" },
    { id: "tkt_2", status: "assigned" },
  ]);
});

test("getDispatchToday uses tenant timezone instead of UTC rollover", () => {
  const instant = new Date("2026-03-24T01:30:00.000Z");

  assert.equal(getDispatchToday("America/Chicago", instant), "2026-03-23");
  assert.equal(getDispatchToday("America/New_York", instant), "2026-03-23");
  assert.equal(getDispatchToday("UTC", instant), "2026-03-24");
});

test("queued tickets expose late minutes and needs-truck classification", () => {
  const queuedNoTruck = {
    scheduledTime: new Date("2026-03-24T14:00:00.000Z"),
    status: "scheduled" as const,
    truckId: null,
    outcomeType: null,
    voidedAt: null,
  };

  assert.equal(
    getTicketLateMinutes(queuedNoTruck, new Date("2026-03-24T14:17:00.000Z")),
    17,
  );
  assert.equal(isTicketNeedingTruck(queuedNoTruck), true);
  assert.equal(
    getTicketLateMinutes({ scheduledTime: queuedNoTruck.scheduledTime, status: "loaded" }, new Date("2026-03-24T14:17:00.000Z")),
    null,
  );
});

test("getDispatchPipelineSummary computes in-pipeline quantity and next load preview", () => {
  const order = {
    status: "scheduled" as const,
    quantityOrdered: 35,
    quantityDelivered: 10,
    loadSize: 10,
    loadSpacingMin: 20,
    requestedTime: new Date("2026-03-24T13:00:00.000Z"),
  };
  const tickets = [
    {
      status: "completed" as const,
      voidedAt: null,
      outcomeType: null,
      quantityYd: 10,
      loadNumber: 1,
      totalLoads: 4,
      scheduledTime: new Date("2026-03-24T13:00:00.000Z"),
      truckId: "trk_1",
    },
    {
      status: "assigned" as const,
      voidedAt: null,
      outcomeType: null,
      quantityYd: 10,
      loadNumber: 2,
      totalLoads: 4,
      scheduledTime: new Date("2026-03-24T13:20:00.000Z"),
      truckId: "trk_2",
    },
  ];

  const summary = getDispatchPipelineSummary(order, tickets, "America/Chicago");

  assert.equal(summary.quantityInPipeline, 10);
  assert.equal(summary.quantityRemaining, 15);
  assert.equal(summary.nextLoad?.loadNumber, 3);
  assert.equal(summary.nextLoad?.quantityYd, 10);
  assert.equal(summary.nextLoad?.loadLabel, "3/4");
  assert.equal(summary.nextLoad?.scheduledTime.toISOString(), "2026-03-24T13:40:00.000Z");
});

test("getDispatchOrderState blocks held and will-call orders and marks existing needs-truck loads", () => {
  assert.deepEqual(
    getDispatchOrderState(
      { status: "scheduled", orderType: "will_call", releasedAt: null, heldAt: null },
      { quantityRemaining: 10, hasUnassignedQueuedTicket: false },
    ),
    {
      dispatchState: "blocked",
      dispatchBlockReason: "Release will-call order before dispatch.",
    },
  );

  assert.deepEqual(
    getDispatchOrderState(
      { status: "scheduled", orderType: "standard", releasedAt: new Date("2026-03-24T13:00:00.000Z"), heldAt: null },
      { quantityRemaining: 10, hasUnassignedQueuedTicket: true },
    ),
    {
      dispatchState: "needs_truck",
      dispatchBlockReason: "Existing scheduled load still needs a truck.",
    },
  );
});

test("shouldIncludeFleetTruck follows home or assigned plant membership", () => {
  const truck = {
    homePlantId: "plant_a",
    assignedPlantId: "plant_b",
  };

  assert.equal(shouldIncludeFleetTruck(truck, null), true);
  assert.equal(shouldIncludeFleetTruck(truck, "plant_a"), true);
  assert.equal(shouldIncludeFleetTruck(truck, "plant_b"), true);
  assert.equal(shouldIncludeFleetTruck(truck, "plant_c"), false);
});
