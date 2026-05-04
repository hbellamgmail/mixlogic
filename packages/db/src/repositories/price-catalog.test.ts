import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients } from "../client";
import { additives, areas, customers, extras, mixes, plants, prices, projects } from "../schema";
import { createPriceConfigRepository } from "./price-config";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";
const FIXTURE_TIMESTAMP = new Date("2026-03-20T12:00:00.000Z");

function makeTenantId() {
  return `test_pricing_catalog_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
    throw new Error("DATABASE_URL is required for price catalog repository tests.");
  }

  try {
    await db.delete(prices).where(eq(prices.tenantId, tenantId));
    await db.delete(projects).where(eq(projects.tenantId, tenantId));
    await db.delete(customers).where(eq(customers.tenantId, tenantId));
    await db.delete(plants).where(eq(plants.tenantId, tenantId));
    await db.delete(areas).where(eq(areas.tenantId, tenantId));
    await db.delete(additives).where(eq(additives.tenantId, tenantId));
    await db.delete(extras).where(eq(extras.tenantId, tenantId));
    await db.delete(mixes).where(eq(mixes.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

test("price catalog repository paginates, searches, filters, and summarizes correctly", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;

  if (!db) {
    throw new Error("DATABASE_URL is required for price catalog repository tests.");
  }

  const repository = createPriceConfigRepository(clients);

  const areaId = `area_${tenantId}`;
  const plantId = `plant_${tenantId}`;
  const customerId = `cust_${tenantId}`;
  const projectId = `job_${tenantId}`;
  const additiveId = `add_${tenantId}`;
  const extraId = `ext_${tenantId}`;
  const deletedMixId = `mix_deleted_${tenantId}`;

  const mixRows = Array.from({ length: 51 }, (_, index) => {
    const seq = String(index + 1).padStart(3, "0");
    return {
      id: `mix_${tenantId}_${seq}`,
      tenantId,
      externalId: `MIX-${seq}-${tenantId.slice(-4).toUpperCase()}`,
      code: `MX-${seq}`,
      name: `Catalog Mix ${String(index + 1).padStart(2, "0")}`,
      specs: makeConcreteSpecs(),
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    };
  });

  const priceRows = mixRows.map((mix, index) => ({
    id: `prc_${tenantId}_base_${String(index + 1).padStart(3, "0")}`,
    tenantId,
    productType: "mix" as const,
    productId: mix.id,
    scope: "base" as const,
    scopeId: null,
    pricePerUnit: String(100 + index),
    calcRate: null,
    calcMethod: null,
    calcThreshold: null,
    waived: false,
    minQuantity: null,
    effectiveFrom: new Date(`2026-03-${String((index % 20) + 1).padStart(2, "0")}T00:00:00.000Z`),
    effectiveTo: null,
    status: "active" as const,
    notes: `Catalog rule ${index + 1}`,
    createdBy: "usr_test",
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    deletedAt: null,
  }));

  const additivePriceId = `prc_${tenantId}_additive`;
  const extraPriceId = `prc_${tenantId}_extra`;
  const customerPriceId = `prc_${tenantId}_customer`;
  const areaPriceId = `prc_${tenantId}_area`;
  const deletedPriceId = `prc_${tenantId}_deleted`;

  try {
    await db.insert(areas).values({
      id: areaId,
      tenantId,
      name: "North Metro",
      externalId: `AREA-${tenantId.slice(-6).toUpperCase()}`,
      status: "active",
      description: "Primary metro area",
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    });

    await db.insert(plants).values({
      id: plantId,
      tenantId,
      externalId: `PLANT-${tenantId.slice(-6).toUpperCase()}`,
      name: "Alpha Plant",
      lat: 0,
      lng: 0,
      status: "active",
      cementSiloPct: 0,
      aggBinLevels: {},
      batchQueueCount: 0,
      currentBatchTicketId: null,
      avgBatchCycleMin: 0,
      trucksOnYard: 0,
      lastUpdate: FIXTURE_TIMESTAMP,
      areaId,
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    });

    await db.insert(customers).values({
      id: customerId,
      tenantId,
      externalId: `CUST-${tenantId.slice(-6).toUpperCase()}`,
      code: `ACME-${tenantId.slice(-6).toUpperCase()}`,
      name: "Acme Concrete",
      customerType: "contractor",
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    });

    await db.insert(projects).values({
      id: projectId,
      tenantId,
      externalId: `JOB-${tenantId.slice(-6).toUpperCase()}`,
      customerId,
      code: `JOB-${tenantId.slice(-4).toUpperCase()}`,
      name: "Alpha Tower",
      siteAddress: {
        street: "1 Main St",
        city: "Austin",
        state: "TX",
        zip: "78701",
        country: "US",
      },
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    });

    await db.insert(additives).values({
      id: additiveId,
      tenantId,
      externalId: `ADD-${tenantId.slice(-6).toUpperCase()}`,
      code: "AD-RET",
      name: "Retarder",
      unitOfMeasure: "gal",
      pricePerUnit: "12.50",
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    });

    await db.insert(extras).values({
      id: extraId,
      tenantId,
      externalId: `EXT-${tenantId.slice(-6).toUpperCase()}`,
      code: "EX-PUMP",
      name: "Pump Washout",
      extraType: "service",
      calcMethod: "flat",
      calcRate: "25.0000",
      trigger: "manual",
      createdAt: FIXTURE_TIMESTAMP,
      updatedAt: FIXTURE_TIMESTAMP,
    });

    await db.insert(mixes).values([
      ...mixRows,
      {
        id: deletedMixId,
        tenantId,
        externalId: `MIX-GHOST-${tenantId.slice(-4).toUpperCase()}`,
        code: "MX-GHOST",
        name: "Ghost Mix",
        specs: makeConcreteSpecs(),
        createdAt: FIXTURE_TIMESTAMP,
        updatedAt: FIXTURE_TIMESTAMP,
      },
    ]);

    await db.insert(prices).values([
      ...priceRows,
      {
        id: additivePriceId,
        tenantId,
        productType: "additive",
        productId: additiveId,
        scope: "base",
        scopeId: null,
        pricePerUnit: "12.50",
        calcRate: null,
        calcMethod: null,
        calcThreshold: null,
        waived: false,
        minQuantity: null,
        effectiveFrom: new Date("2026-03-01T00:00:00.000Z"),
        effectiveTo: null,
        status: "active",
        notes: "Retarder catalog rule",
        createdBy: "usr_test",
        createdAt: FIXTURE_TIMESTAMP,
        updatedAt: FIXTURE_TIMESTAMP,
        deletedAt: null,
      },
      {
        id: extraPriceId,
        tenantId,
        productType: "extra",
        productId: extraId,
        scope: "base",
        scopeId: null,
        pricePerUnit: null,
        calcRate: "25.0000",
        calcMethod: "flat",
        calcThreshold: null,
        waived: false,
        minQuantity: null,
        effectiveFrom: new Date("2026-03-02T00:00:00.000Z"),
        effectiveTo: null,
        status: "active",
        notes: "Pump washout after-hours service",
        createdBy: "usr_test",
        createdAt: FIXTURE_TIMESTAMP,
        updatedAt: FIXTURE_TIMESTAMP,
        deletedAt: null,
      },
      {
        id: customerPriceId,
        tenantId,
        productType: "mix",
        productId: mixRows[0]!.id,
        scope: "customer",
        scopeId: customerId,
        pricePerUnit: "140.00",
        calcRate: null,
        calcMethod: null,
        calcThreshold: null,
        waived: false,
        minQuantity: null,
        effectiveFrom: new Date("2026-03-03T00:00:00.000Z"),
        effectiveTo: null,
        status: "active",
        notes: "Acme contract override",
        createdBy: "usr_test",
        createdAt: FIXTURE_TIMESTAMP,
        updatedAt: FIXTURE_TIMESTAMP,
        deletedAt: null,
      },
      {
        id: areaPriceId,
        tenantId,
        productType: "mix",
        productId: mixRows[1]!.id,
        scope: "area",
        scopeId: areaId,
        pricePerUnit: "135.00",
        calcRate: null,
        calcMethod: null,
        calcThreshold: null,
        waived: false,
        minQuantity: null,
        effectiveFrom: new Date("2026-03-04T00:00:00.000Z"),
        effectiveTo: null,
        status: "draft",
        notes: "North Metro spring draft",
        createdBy: "usr_test",
        createdAt: FIXTURE_TIMESTAMP,
        updatedAt: FIXTURE_TIMESTAMP,
        deletedAt: null,
      },
      {
        id: deletedPriceId,
        tenantId,
        productType: "mix",
        productId: deletedMixId,
        scope: "base",
        scopeId: null,
        pricePerUnit: "999.00",
        calcRate: null,
        calcMethod: null,
        calcThreshold: null,
        waived: false,
        minQuantity: null,
        effectiveFrom: new Date("2026-03-05T00:00:00.000Z"),
        effectiveTo: null,
        status: "active",
        notes: "Ghost price should stay hidden",
        createdBy: "usr_test",
        createdAt: FIXTURE_TIMESTAMP,
        updatedAt: FIXTURE_TIMESTAMP,
        deletedAt: FIXTURE_TIMESTAMP,
      },
    ]);

    const summary = await repository.getCatalogSummary(tenantId);
    assert.deepEqual(summary, {
      totalRules: 55,
      activeRules: 54,
      draftRules: 1,
      overrideRules: 2,
      baseRules: 53,
      waivedRules: 0,
    });

    const pageOne = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
    });
    const pageTwo = await repository.listCatalogPage(tenantId, {
      page: 2,
      pageSize: 50,
    });

    assert.equal(pageOne.totalItems, 55);
    assert.equal(pageOne.totalPages, 2);
    assert.equal(pageOne.page, 1);
    assert.equal(pageOne.items.length, 50);
    assert.equal(pageOne.hasPrevious, false);
    assert.equal(pageOne.hasNext, true);
    assert.deepEqual(
      pageOne.items.slice(0, 6).map((row) => row.id),
      [
        additivePriceId,
        extraPriceId,
        priceRows[0]!.id,
        customerPriceId,
        priceRows[1]!.id,
        areaPriceId,
      ],
    );

    assert.equal(pageTwo.page, 2);
    assert.equal(pageTwo.items.length, 5);
    assert.equal(pageTwo.hasPrevious, true);
    assert.equal(pageTwo.hasNext, false);

    const combinedIds = [...pageOne.items, ...pageTwo.items].map((row) => row.id);
    assert.equal(combinedIds.length, 55);
    assert.equal(new Set(combinedIds).size, 55);

    const productSearch = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
      search: "retarder",
    });
    assert.equal(productSearch.totalItems, 1);
    assert.equal(productSearch.items[0]?.id, additivePriceId);

    const scopeSearch = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
      search: "acme concrete",
    });
    assert.equal(scopeSearch.totalItems, 1);
    assert.equal(scopeSearch.items[0]?.id, customerPriceId);
    assert.equal(scopeSearch.items[0]?.scopeEntityName, "Acme Concrete");

    const notesSearch = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
      search: "washout",
    });
    assert.equal(notesSearch.totalItems, 1);
    assert.equal(notesSearch.items[0]?.id, extraPriceId);

    const scopedFilter = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
      productTypes: ["mix"],
      scopes: ["customer"],
      statuses: ["active"],
    });
    assert.equal(scopedFilter.totalItems, 1);
    assert.equal(scopedFilter.items[0]?.id, customerPriceId);

    const draftAreaFilter = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
      scopes: ["area"],
      statuses: ["draft"],
    });
    assert.equal(draftAreaFilter.totalItems, 1);
    assert.equal(draftAreaFilter.items[0]?.id, areaPriceId);

    const deletedSearch = await repository.listCatalogPage(tenantId, {
      page: 1,
      pageSize: 50,
      search: "ghost",
    });
    assert.equal(deletedSearch.totalItems, 0);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
