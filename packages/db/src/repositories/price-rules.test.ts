import assert from "node:assert/strict";
import test from "node:test";

import type { Price } from "@dcop/types";

import {
  normalizePriceScopeChain,
  priceDateRangesOverlap,
  selectResolvedPriceCandidate,
} from "./price-rules";

function makePrice(overrides: Partial<Price> = {}): Price {
  return {
    id: "prc_1",
    tenantId: "tenant_1",
    productType: "mix",
    productId: "mix_1",
    scope: "base",
    scopeId: null,
    pricePerUnit: 120,
    calcRate: null,
    calcMethod: null,
    calcThreshold: null,
    waived: false,
    minQuantity: null,
    effectiveFrom: new Date("2026-03-01T00:00:00.000Z"),
    effectiveTo: null,
    status: "active",
    notes: null,
    createdBy: "usr_1",
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    deletedAt: null,
    ...overrides,
  };
}

test("normalizePriceScopeChain sorts by pricing precedence and appends base", () => {
  const normalized = normalizePriceScopeChain([
    { scope: "plant", scopeId: "plant_1" },
    { scope: "area", scopeId: "area_1" },
    { scope: "base", scopeId: null },
    { scope: "job", scopeId: "job_1" },
    { scope: "customer", scopeId: "cust_1" },
  ]);

  assert.deepEqual(normalized, [
    { scope: "job", scopeId: "job_1" },
    { scope: "customer", scopeId: "cust_1" },
    { scope: "plant", scopeId: "plant_1" },
    { scope: "area", scopeId: "area_1" },
    { scope: "base", scopeId: null },
  ]);
});

test("normalizePriceScopeChain drops malformed non-base entries and deduplicates scopes", () => {
  const normalized = normalizePriceScopeChain([
    { scope: "plant", scopeId: null },
    { scope: "customer", scopeId: "cust_1" },
    { scope: "customer", scopeId: "cust_1" },
  ]);

  assert.deepEqual(normalized, [
    { scope: "customer", scopeId: "cust_1" },
    { scope: "base", scopeId: null },
  ]);
});

test("selectResolvedPriceCandidate honors fixed precedence even when input chain is unordered", () => {
  const winner = selectResolvedPriceCandidate(
    [
      makePrice({ id: "prc_base", scope: "base", scopeId: null, pricePerUnit: 100 }),
      makePrice({ id: "prc_area", scope: "area", scopeId: "area_1", pricePerUnit: 96 }),
      makePrice({ id: "prc_customer", scope: "customer", scopeId: "cust_1", pricePerUnit: 92 }),
      makePrice({ id: "prc_job", scope: "job", scopeId: "job_1", pricePerUnit: 88 }),
    ],
    [
      { scope: "base", scopeId: null },
      { scope: "area", scopeId: "area_1" },
      { scope: "customer", scopeId: "cust_1" },
      { scope: "job", scopeId: "job_1" },
    ],
  );

  assert.equal(winner?.id, "prc_job");
});

test("selectResolvedPriceCandidate evaluates area after plant and before base", () => {
  const winner = selectResolvedPriceCandidate(
    [
      makePrice({ id: "prc_base", scope: "base", scopeId: null, pricePerUnit: 100 }),
      makePrice({ id: "prc_area", scope: "area", scopeId: "area_1", pricePerUnit: 94 }),
      makePrice({ id: "prc_plant", scope: "plant", scopeId: "plant_1", pricePerUnit: 90 }),
    ],
    [
      { scope: "plant", scopeId: "plant_1" },
      { scope: "area", scopeId: "area_1" },
      { scope: "base", scopeId: null },
    ],
  );

  assert.equal(winner?.id, "prc_plant");
});

test("selectResolvedPriceCandidate prefers the highest qualifying minimum quantity within a scope", () => {
  const winner = selectResolvedPriceCandidate(
    [
      makePrice({ id: "prc_default", minQuantity: null, pricePerUnit: 120 }),
      makePrice({ id: "prc_20yd", minQuantity: 20, pricePerUnit: 110 }),
      makePrice({ id: "prc_40yd", minQuantity: 40, pricePerUnit: 105 }),
    ],
    [{ scope: "base", scopeId: null }],
    32,
  );

  assert.equal(winner?.id, "prc_20yd");
});

test("selectResolvedPriceCandidate breaks overlapping ties with the latest effectiveFrom", () => {
  const winner = selectResolvedPriceCandidate(
    [
      makePrice({
        id: "prc_old",
        scope: "customer",
        scopeId: "cust_1",
        pricePerUnit: 95,
        effectiveFrom: new Date("2026-03-01T00:00:00.000Z"),
      }),
      makePrice({
        id: "prc_new",
        scope: "customer",
        scopeId: "cust_1",
        pricePerUnit: 90,
        effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
      }),
    ],
    [{ scope: "customer", scopeId: "cust_1" }],
  );

  assert.equal(winner?.id, "prc_new");
});

test("priceDateRangesOverlap handles open-ended and closed date windows", () => {
  assert.equal(
    priceDateRangesOverlap(
      new Date("2026-03-01T00:00:00.000Z"),
      new Date("2026-03-31T00:00:00.000Z"),
      new Date("2026-03-15T00:00:00.000Z"),
      null,
    ),
    true,
  );

  assert.equal(
    priceDateRangesOverlap(
      new Date("2026-03-01T00:00:00.000Z"),
      new Date("2026-03-31T00:00:00.000Z"),
      new Date("2026-04-01T00:00:00.000Z"),
      null,
    ),
    false,
  );
});
