import assert from "node:assert/strict";
import test from "node:test";

import {
  getEffectiveOutcomeType,
  getEffectiveResponsibility,
  hasCancelledOutcome,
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
