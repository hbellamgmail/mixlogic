import assert from "node:assert/strict";
import test from "node:test";

import type { Price, PriceCreateInput } from "@dcop/types";
import { TRPCError } from "@trpc/server";

import type { Context } from "../context";
import { pricingRouter } from "./pricing";

function makePrice(overrides: Partial<Price> = {}): Price {
  return {
    id: "prc_existing",
    tenantId: "tenant_1",
    productType: "mix",
    productId: "mix_1",
    scope: "customer",
    scopeId: "cust_1",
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

function makeContext(overrides?: {
  overlappingPrice?: Price | null;
  currentPrice?: Price | null;
}) {
  const repositories = {
    price: {
      findOverlappingActivePrice: async () => overrides?.overlappingPrice ?? null,
      create: async (_id: string, _tenantId: string, input: PriceCreateInput) =>
        makePrice({ id: "prc_created", ...input }),
      bulkCreate: async () => [],
      getById: async () => overrides?.currentPrice ?? null,
      update: async (_priceId: string, _tenantId: string, input: Record<string, unknown>) =>
        overrides?.currentPrice ? { ...overrides.currentPrice, ...input } : null,
      softDelete: async () => true,
      listByTenant: async () => [],
      listByScope: async () => [],
      listByProduct: async () => [],
      listByCustomer: async () => [],
      listByJob: async () => [],
      resolvePrice: async () => null,
    },
    mix: { getById: async () => ({ id: "mix_1" }) },
    additive: { getById: async () => null },
    extra: { getById: async () => null },
    area: { getById: async () => ({ id: "area_1" }) },
    plant: { getById: async () => ({ id: "plant_1" }) },
    customer: { getById: async () => ({ id: "cust_1" }) },
    job: { getById: async () => ({ id: "job_1" }) },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    tenantId: "tenant_1",
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "dispatcher" } as Context["membership"],
    clients: {} as Context["clients"],
    repositories,
    state: {} as Context["state"],
    publish: () => undefined,
  } satisfies Context;
}

test("pricing.create rejects overlapping active prices", async () => {
  const caller = pricingRouter.createCaller(
    makeContext({
      overlappingPrice: makePrice(),
    }),
  );

  await assert.rejects(
    () =>
      caller.create({
        productType: "mix",
        productId: "mix_1",
        scope: "customer",
        scopeId: "cust_1",
        pricePerUnit: 125,
        waived: false,
        effectiveFrom: new Date("2026-03-15T00:00:00.000Z"),
        status: "active",
      }),
    (error: unknown) =>
      error instanceof TRPCError &&
      error.code === "CONFLICT" &&
      error.message.includes("Active prices cannot overlap"),
  );
});

test("pricing.update validates the merged row before saving", async () => {
  const currentPrice = makePrice({
    scope: "base",
    scopeId: null,
    effectiveFrom: new Date("2026-04-10T00:00:00.000Z"),
    effectiveTo: null,
  });
  const caller = pricingRouter.createCaller(
    makeContext({
      currentPrice,
    }),
  );

  await assert.rejects(
    () =>
      caller.update({
        priceId: currentPrice.id,
        effectiveTo: new Date("2026-04-01T00:00:00.000Z"),
      }),
    /effectiveTo must be on or after effectiveFrom/,
  );
});
