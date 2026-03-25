import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients } from "../client";
import { mixes, prices } from "../schema";
import { createPriceConfigRepository } from "./price-config";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";
const FIXTURE_TIMESTAMP = new Date("2026-03-20T12:00:00.000Z");

function makeTenantId() {
  return `test_price_activation_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeConcreteSpecs() {
  return {
    psiRating: 4000,
    slumpIn: 4,
    maxAggSizeIn: 1,
    airEntrained: false,
    cementType: null,
    maxDrumTimeMin: 90,
  };
}

async function cleanupTenant(tenantId: string) {
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  try {
    await db.delete(prices).where(eq(prices.tenantId, tenantId));
    await db.delete(mixes).where(eq(mixes.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

async function insertMix(db: NonNullable<ReturnType<typeof createDatabaseClients>["database"]["db"]>, tenantId: string, mixId: string) {
  await db.insert(mixes).values({
    id: mixId,
    tenantId,
    externalId: `MIX-${tenantId.slice(-6).toUpperCase()}`,
    code: "MX-001",
    name: "Test Mix",
    specs: makeConcreteSpecs(),
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
  });
}

function makePriceRow(overrides: Partial<typeof prices.$inferInsert> = {}): typeof prices.$inferInsert {
  return {
    id: "prc_base",
    tenantId: "tenant",
    productType: "mix",
    productId: "mix_1",
    scope: "base",
    scopeId: null,
    pricePerUnit: "120.00",
    calcRate: null,
    calcMethod: null,
    calcThreshold: null,
    waived: false,
    minQuantity: null,
    effectiveFrom: new Date("2026-03-01T00:00:00.000Z"),
    effectiveTo: null,
    status: "active",
    notes: null,
    createdBy: "usr_test",
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    deletedAt: null,
    ...overrides,
  };
}

test("previewActivation returns replaceable and createReplacingActive closes the old active row", async () => {
  const tenantId = makeTenantId();
  const mixId = `mix_${tenantId}`;
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  try {
    await insertMix(db, tenantId, mixId);
    await db.insert(prices).values(
      makePriceRow({
        id: `prc_old_${tenantId}`,
        tenantId,
        productId: mixId,
      }),
    );

    const preview = await repository.previewActivation(tenantId, {
      productType: "mix",
      productId: mixId,
      scope: "base",
      scopeId: null,
      pricePerUnit: 125,
      calcRate: null,
      calcMethod: null,
      calcThreshold: null,
      waived: false,
      effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      effectiveTo: null,
      status: "active",
      notes: "Replacement rule",
    });

    assert.equal(preview.outcome, "replaceable");

    const created = await repository.createReplacingActive(
      `prc_new_${tenantId}`,
      tenantId,
      {
        productType: "mix",
        productId: mixId,
        scope: "base",
        scopeId: null,
        pricePerUnit: 125,
        calcRate: null,
        calcMethod: null,
        calcThreshold: null,
        waived: false,
        effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
        effectiveTo: null,
        status: "active",
        notes: "Replacement rule",
        replaceExistingActive: true,
      },
      preview,
      "usr_test",
    );

    assert.equal(created.id, `prc_new_${tenantId}`);

    const rows = await repository.listByTenant(tenantId);
    const oldRow = rows.find((row) => row.id === `prc_old_${tenantId}`);
    const newRow = rows.find((row) => row.id === `prc_new_${tenantId}`);

    assert.equal(oldRow?.effectiveTo?.toISOString(), "2026-03-23T00:00:00.000Z");
    assert.equal(newRow?.status, "active");
    assert.equal(newRow?.minQuantity, null);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("previewActivation returns none for draft pricing rules", async () => {
  const tenantId = makeTenantId();
  const mixId = `mix_${tenantId}`;
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  try {
    await insertMix(db, tenantId, mixId);
    await db.insert(prices).values(
      makePriceRow({
        id: `prc_old_${tenantId}`,
        tenantId,
        productId: mixId,
      }),
    );

    const preview = await repository.previewActivation(tenantId, {
      productType: "mix",
      productId: mixId,
      scope: "base",
      scopeId: null,
      pricePerUnit: 125,
      calcRate: null,
      calcMethod: null,
      calcThreshold: null,
      waived: false,
      effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      effectiveTo: null,
      status: "draft",
      notes: null,
    });

    assert.equal(preview.outcome, "none");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("updateReplacingActive promotes a draft row and closes the replaced active row", async () => {
  const tenantId = makeTenantId();
  const mixId = `mix_${tenantId}`;
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  try {
    await insertMix(db, tenantId, mixId);
    await db.insert(prices).values([
      makePriceRow({
        id: `prc_active_${tenantId}`,
        tenantId,
        productId: mixId,
        pricePerUnit: "120.00",
      }),
      makePriceRow({
        id: `prc_draft_${tenantId}`,
        tenantId,
        productId: mixId,
        pricePerUnit: "125.00",
        status: "draft",
        effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      }),
    ]);

    const preview = await repository.previewActivation(tenantId, {
      productType: "mix",
      productId: mixId,
      scope: "base",
      scopeId: null,
      pricePerUnit: 125,
      calcRate: null,
      calcMethod: null,
      calcThreshold: null,
      waived: false,
      effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      effectiveTo: null,
      status: "active",
      notes: null,
      priceId: `prc_draft_${tenantId}`,
    });

    assert.equal(preview.outcome, "replaceable");

    const updated = await repository.updateReplacingActive(
      `prc_draft_${tenantId}`,
      tenantId,
      { status: "active", replaceExistingActive: true },
      preview,
    );

    assert.equal(updated?.status, "active");

    const rows = await repository.listByTenant(tenantId);
    const activeRow = rows.find((row) => row.id === `prc_active_${tenantId}`);
    const draftRow = rows.find((row) => row.id === `prc_draft_${tenantId}`);

    assert.equal(activeRow?.effectiveTo?.toISOString(), "2026-03-23T00:00:00.000Z");
    assert.equal(draftRow?.status, "active");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("previewActivation blocks multiple overlapping active rules", async () => {
  const tenantId = makeTenantId();
  const mixId = `mix_${tenantId}`;
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  try {
    await insertMix(db, tenantId, mixId);
    await db.insert(prices).values([
      makePriceRow({
        id: `prc_old_1_${tenantId}`,
        tenantId,
        productId: mixId,
      }),
      makePriceRow({
        id: `prc_old_2_${tenantId}`,
        tenantId,
        productId: mixId,
        effectiveFrom: new Date("2026-03-10T00:00:00.000Z"),
      }),
    ]);

    const preview = await repository.previewActivation(tenantId, {
      productType: "mix",
      productId: mixId,
      scope: "base",
      scopeId: null,
      pricePerUnit: 125,
      calcRate: null,
      calcMethod: null,
      calcThreshold: null,
      waived: false,
      effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      effectiveTo: null,
      status: "active",
      notes: null,
    });

    assert.equal(preview.outcome, "blocked");
    if (preview.outcome === "blocked") {
      assert.equal(preview.reason, "multiple_active_overlaps");
      assert.equal(preview.conflictingPrices.length, 2);
    }
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("previewActivation blocks legacy tiered rows", async () => {
  const tenantId = makeTenantId();
  const mixId = `mix_${tenantId}`;
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  try {
    await insertMix(db, tenantId, mixId);
    await db.insert(prices).values(
      makePriceRow({
        id: `prc_old_${tenantId}`,
        tenantId,
        productId: mixId,
        minQuantity: "5",
      }),
    );

    const preview = await repository.previewActivation(tenantId, {
      productType: "mix",
      productId: mixId,
      scope: "base",
      scopeId: null,
      pricePerUnit: 125,
      calcRate: null,
      calcMethod: null,
      calcThreshold: null,
      waived: false,
      effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      effectiveTo: null,
      status: "active",
      notes: null,
    });

    assert.equal(preview.outcome, "blocked");
    if (preview.outcome === "blocked") {
      assert.equal(preview.reason, "legacy_tiered_rows");
      assert.equal(preview.conflictingPrices[0]?.id, `prc_old_${tenantId}`);
    }
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("previewActivation blocks backdated replacements", async () => {
  const tenantId = makeTenantId();
  const mixId = `mix_${tenantId}`;
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price activation repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  try {
    await insertMix(db, tenantId, mixId);
    await db.insert(prices).values(
      makePriceRow({
        id: `prc_old_${tenantId}`,
        tenantId,
        productId: mixId,
        effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      }),
    );

    const preview = await repository.previewActivation(tenantId, {
      productType: "mix",
      productId: mixId,
      scope: "base",
      scopeId: null,
      pricePerUnit: 125,
      calcRate: null,
      calcMethod: null,
      calcThreshold: null,
      waived: false,
      effectiveFrom: new Date("2026-03-24T00:00:00.000Z"),
      effectiveTo: null,
      status: "active",
      notes: null,
    });

    assert.equal(preview.outcome, "blocked");
    if (preview.outcome === "blocked") {
      assert.equal(preview.reason, "backdated_replacement");
      assert.equal(preview.conflictingPrices[0]?.id, `prc_old_${tenantId}`);
    }
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
