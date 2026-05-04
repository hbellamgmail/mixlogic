import assert from "node:assert/strict";
import test from "node:test";

import type {
  Price,
  PriceActivationPreview,
  PriceCatalogPage,
  PriceCatalogQueryInput,
  PriceCatalogSummary,
  PriceCreateInput,
} from "@dcop/types";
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

function makeCatalogPage(): PriceCatalogPage {
  return {
    items: [
      {
        ...makePrice({
          scope: "base",
          scopeId: null,
        }),
        productName: "MX-001 — Test Mix",
        scopeEntityName: null,
      },
    ],
    page: 1,
    pageSize: 50,
    totalItems: 1,
    totalPages: 1,
    hasPrevious: false,
    hasNext: false,
  };
}

function makeContext(overrides?: {
  activationPreview?: PriceActivationPreview;
  currentPrice?: Price | null;
  catalogPage?: PriceCatalogPage;
  summary?: PriceCatalogSummary;
  onListCatalog?: (input: PriceCatalogQueryInput) => void;
  onCreate?: (input: PriceCreateInput) => void;
  onCreateReplacingActive?: (input: PriceCreateInput) => void;
  onUpdate?: (input: Record<string, unknown>) => void;
  onUpdateReplacingActive?: (input: Record<string, unknown>) => void;
}) {
  const repositories = {
    price: {
      previewActivation: async () =>
        overrides?.activationPreview ?? {
          outcome: "none",
          message: "No active pricing conflict was found for this rule.",
        },
      create: async (_id: string, _tenantId: string, input: PriceCreateInput) => {
        overrides?.onCreate?.(input);
        return makePrice({ id: "prc_created", ...input, minQuantity: null });
      },
      createReplacingActive: async (_id: string, _tenantId: string, input: PriceCreateInput) => {
        overrides?.onCreateReplacingActive?.(input);
        return makePrice({ id: "prc_created", ...input, minQuantity: null });
      },
      bulkCreate: async () => [],
      getById: async () => overrides?.currentPrice ?? null,
      update: async (_priceId: string, _tenantId: string, input: Record<string, unknown>) => {
        overrides?.onUpdate?.(input);
        return overrides?.currentPrice ? { ...overrides.currentPrice, ...input, minQuantity: null } : null;
      },
      updateReplacingActive: async (_priceId: string, _tenantId: string, input: Record<string, unknown>) => {
        overrides?.onUpdateReplacingActive?.(input);
        return overrides?.currentPrice ? { ...overrides.currentPrice, ...input, minQuantity: null } : null;
      },
      softDelete: async () => true,
      listByTenant: async () => [],
      listByScope: async () => [],
      listByProduct: async () => [],
      listByCustomer: async () => [],
      listByProject: async () => [],
      listCatalogPage: async (_tenantId: string, input: PriceCatalogQueryInput) => {
        overrides?.onListCatalog?.(input);
        return overrides?.catalogPage ?? makeCatalogPage();
      },
      getCatalogSummary: async () =>
        overrides?.summary ?? {
          totalRules: 1,
          activeRules: 1,
          draftRules: 0,
          overrideRules: 0,
          baseRules: 1,
          waivedRules: 0,
        },
      resolvePrice: async () => null,
    },
    mix: { getById: async () => ({ id: "mix_1" }) },
    additive: { getById: async () => null },
    extra: { getById: async () => null },
    area: { getById: async () => ({ id: "area_1" }) },
    plant: { getById: async () => ({ id: "plant_1" }) },
    customer: { getById: async () => ({ id: "cust_1" }) },
    project: { getById: async () => ({ id: "job_1" }) },
  } as unknown as Context["repositories"];

  return {
    env: {} as Context["env"],
    requestedTenantId: "tenant_1",
    tenantId: "tenant_1",
    tenantSelectionRequired: false,
    user: { id: "usr_1" } as Context["user"],
    membership: { role: "dispatcher" } as Context["membership"],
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
      effectivePermissions: {
        pricing: ["read", "write", "approve", "delete"],
        dispatch: ["read", "write"],
        customers: ["read"],
        orders: ["read"],
        materials: ["read"],
        mix_designs: ["read"],
        plant_ops: ["read"],
        settings: ["read", "write"],
      },
    },
    publish: () => undefined,
  } satisfies Context;
}

test("pricing.previewActivation returns the repository preview result", async () => {
  const caller = pricingRouter.createCaller(
    makeContext({
      activationPreview: {
        outcome: "replaceable",
        message: "Replace the current active rule.",
        existingPrice: makePrice(),
        closesOn: new Date("2026-03-14T00:00:00.000Z"),
      },
    }),
  );

  const preview = await caller.previewActivation({
    productType: "mix",
    productId: "mix_1",
    scope: "customer",
    scopeId: "cust_1",
    pricePerUnit: 125,
    waived: false,
    effectiveFrom: new Date("2026-03-15T00:00:00.000Z"),
    status: "active",
  });

  assert.equal(preview.outcome, "replaceable");
});

test("pricing.create rejects overlapping active prices without explicit replacement", async () => {
  const caller = pricingRouter.createCaller(
    makeContext({
      activationPreview: {
        outcome: "replaceable",
        message: "Active prices cannot overlap for the same product, scope, and date range. Confirm replacement to end prc_existing on 2026-03-14.",
        existingPrice: makePrice(),
        closesOn: new Date("2026-03-14T00:00:00.000Z"),
      },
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
      error.message.includes("Confirm replacement"),
  );
});

test("pricing.create supports explicit replacement when confirmed", async () => {
  let usedReplacementPath = false;
  let usedCreatePath = false;
  const caller = pricingRouter.createCaller(
    makeContext({
      activationPreview: {
        outcome: "replaceable",
        message: "Replace the current active rule.",
        existingPrice: makePrice(),
        closesOn: new Date("2026-03-14T00:00:00.000Z"),
      },
      onCreate: () => {
        usedCreatePath = true;
      },
      onCreateReplacingActive: () => {
        usedReplacementPath = true;
      },
    }),
  );

  const created = await caller.create({
    productType: "mix",
    productId: "mix_1",
    scope: "customer",
    scopeId: "cust_1",
    pricePerUnit: 125,
    waived: false,
    effectiveFrom: new Date("2026-03-15T00:00:00.000Z"),
    status: "active",
    replaceExistingActive: true,
  });

  assert.equal(created.id, "prc_created");
  assert.equal(usedReplacementPath, true);
  assert.equal(usedCreatePath, false);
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

test("pricing.update uses explicit replacement when activation is confirmed", async () => {
  let usedReplacementPath = false;
  let usedNormalUpdatePath = false;
  const currentPrice = makePrice({
    status: "draft",
    effectiveFrom: new Date("2026-03-15T00:00:00.000Z"),
  });
  const caller = pricingRouter.createCaller(
    makeContext({
      currentPrice,
      activationPreview: {
        outcome: "replaceable",
        message: "Replace the current active rule.",
        existingPrice: makePrice({
          id: "prc_active",
          status: "active",
        }),
        closesOn: new Date("2026-03-14T00:00:00.000Z"),
      },
      onUpdate: () => {
        usedNormalUpdatePath = true;
      },
      onUpdateReplacingActive: () => {
        usedReplacementPath = true;
      },
    }),
  );

  const updated = await caller.update({
    priceId: currentPrice.id,
    status: "active",
    replaceExistingActive: true,
  });

  assert.equal(updated.status, "active");
  assert.equal(usedReplacementPath, true);
  assert.equal(usedNormalUpdatePath, false);
});

test("pricing.listCatalog normalizes trimmed search and forwards catalog filters", async () => {
  let capturedInput: PriceCatalogQueryInput | null = null;
  const caller = pricingRouter.createCaller(
    makeContext({
      onListCatalog: (input) => {
        capturedInput = input;
      },
    }),
  );

  const result = await caller.listCatalog({
    page: 2,
    pageSize: 50,
    search: "  acme  ",
    productTypes: ["mix"],
    scopes: ["customer"],
    statuses: ["active"],
  });

  assert.equal(result.page, 1);
  assert.deepEqual(capturedInput, {
    page: 2,
    pageSize: 50,
    search: "acme",
    productTypes: ["mix"],
    scopes: ["customer"],
    statuses: ["active"],
  });
});

test("pricing.listCatalog rejects invalid pagination input", async () => {
  const caller = pricingRouter.createCaller(makeContext());

  await assert.rejects(
    () =>
      caller.listCatalog({
        page: 0,
        pageSize: 50,
      }),
    /greater than or equal to 1/,
  );
});

test("pricing.summary returns tenant-wide catalog totals", async () => {
  const caller = pricingRouter.createCaller(
    makeContext({
      summary: {
        totalRules: 55,
        activeRules: 54,
        draftRules: 1,
        overrideRules: 2,
        baseRules: 53,
        waivedRules: 0,
      },
    }),
  );

  const summary = await caller.summary();

  assert.deepEqual(summary, {
    totalRules: 55,
    activeRules: 54,
    draftRules: 1,
    overrideRules: 2,
    baseRules: 53,
    waivedRules: 0,
  });
});
