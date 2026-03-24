import assert from "node:assert/strict";
import test from "node:test";

import {
  deriveCompletedFulfilledQuantity,
  deriveReturnedFulfilledQuantity,
  getEffectiveOutcomeType,
  getEffectiveResponsibility,
  getTicketPipelineQuantity,
  getTotalFulfilledQuantity,
  hasCancelledOutcome,
  isTicketInPipeline,
} from "./ticket-state-machine";

test("effective outcome type reads explicit v1 value", () => {
  assert.equal(
    getEffectiveOutcomeType({
      outcomeType: "returned",
    }),
    "returned",
  );
});

test("effective responsibility defaults to none when unset", () => {
  assert.equal(
    getEffectiveResponsibility({
      responsibility: null,
    }),
    "none",
  );

  assert.equal(
    getEffectiveResponsibility({
      responsibility: "customer",
    }),
    "customer",
  );
});

test("cancelled tickets remain cancelled and terminal", () => {
  assert.equal(
    getEffectiveOutcomeType({
      outcomeType: "cancelled",
    }),
    "cancelled",
  );

  assert.equal(
    hasCancelledOutcome({
      outcomeType: "cancelled",
    }),
    true,
  );
});

test("completed fulfillment uses discharged quantity when present", () => {
  assert.equal(
    deriveCompletedFulfilledQuantity({
      quantityDischarged: 7,
      quantityYd: 10,
    }),
    7,
  );

  assert.equal(
    deriveCompletedFulfilledQuantity({
      quantityDischarged: null,
      quantityYd: 10,
    }),
    10,
  );
});

test("returned fulfillment defaults to discharged quantity unless overridden", () => {
  assert.equal(
    deriveReturnedFulfilledQuantity({
      quantityDischarged: 4,
    }),
    4,
  );

  assert.equal(
    deriveReturnedFulfilledQuantity({
      quantityDischarged: 4,
    }, 2),
    2,
  );
});

test("pipeline quantity excludes completed, exceptioned, and voided tickets", () => {
  assert.equal(
    isTicketInPipeline({
      status: "in_transit",
      outcomeType: null,
      voidedAt: null,
    }),
    true,
  );

  assert.equal(
    getTicketPipelineQuantity({
      status: "in_transit",
      outcomeType: null,
      voidedAt: null,
      quantityYd: 10,
    }),
    10,
  );

  assert.equal(
    getTicketPipelineQuantity({
      status: "completed",
      outcomeType: null,
      voidedAt: null,
      quantityYd: 10,
    }),
    0,
  );

  assert.equal(
    getTicketPipelineQuantity({
      status: "returning",
      outcomeType: "rejected",
      voidedAt: null,
      quantityYd: 10,
    }),
    0,
  );

  assert.equal(
    getTicketPipelineQuantity({
      status: "loaded",
      outcomeType: null,
      voidedAt: new Date(),
      quantityYd: 10,
    }),
    0,
  );
});

test("total fulfilled quantity excludes voided tickets", () => {
  assert.equal(
    getTotalFulfilledQuantity([
      { fulfilledQuantityYd: 6, voidedAt: null },
      { fulfilledQuantityYd: 2, voidedAt: null },
      { fulfilledQuantityYd: 10, voidedAt: new Date() },
    ]),
    8,
  );
});

