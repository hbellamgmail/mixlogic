import assert from "node:assert/strict";
import test from "node:test";

import {
  getEffectiveOutcomeType,
  getEffectiveResponsibility,
  getLegacyOutcome,
  hasCancelledOutcome,
} from "./ticket-state-machine";

test("legacy rejected tickets with return signals resolve to returned", () => {
  assert.equal(
    getEffectiveOutcomeType({
      outcomeType: null,
      outcome: "rejected_billable",
      returnReason: "site_not_ready",
      returnDisposition: null,
      quantityReturned: null,
    }),
    "returned",
  );

  assert.equal(
    getEffectiveResponsibility({
      responsibility: null,
      outcome: "rejected_billable",
    }),
    "customer",
  );
});

test("explicit v1 outcome type wins over legacy return signals", () => {
  assert.equal(
    getEffectiveOutcomeType({
      outcomeType: "rejected",
      outcome: "rejected_not_billable",
      returnReason: "customer_cancelled",
      returnDisposition: "reclaimed",
      quantityReturned: 8,
    }),
    "rejected",
  );
});

test("legacy rejected tickets without return signals stay rejected", () => {
  assert.equal(
    getEffectiveOutcomeType({
      outcomeType: null,
      outcome: "rejected_disputed",
    }),
    "rejected",
  );

  assert.equal(
    getEffectiveResponsibility({
      responsibility: null,
      outcome: "rejected_disputed",
    }),
    "disputed",
  );
});

test("cancelled tickets remain cancelled and terminal", () => {
  assert.equal(
    getEffectiveOutcomeType({
      outcomeType: null,
      outcome: "cancelled",
    }),
    "cancelled",
  );

  assert.equal(
    hasCancelledOutcome({
      outcomeType: null,
      outcome: "cancelled",
    }),
    true,
  );
});

test("legacy outcome compatibility still derives from responsibility", () => {
  assert.equal(getLegacyOutcome("returned", "customer"), "rejected_billable");
  assert.equal(getLegacyOutcome("returned", "producer"), "rejected_not_billable");
  assert.equal(getLegacyOutcome("returned", "disputed"), "rejected_disputed");
});
