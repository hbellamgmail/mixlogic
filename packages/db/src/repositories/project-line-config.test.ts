import assert from "node:assert/strict";
import test from "node:test";
import { and, eq, isNull } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients } from "../client";
import { customers, extras, mixes, prices, projectLines, projects } from "../schema";
import { createProjectLineConfigRepository } from "./project-line-config";
import { createProjectConfigRepository } from "./project-config";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";

function makeTenantId() {
  return `test_proj_lines_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
  if (!db) throw new Error("DATABASE_URL required for project-line repo tests.");
  try {
    await db.delete(prices).where(eq(prices.tenantId, tenantId));
    await db.delete(projectLines).where(eq(projectLines.tenantId, tenantId));
    await db.delete(projects).where(eq(projects.tenantId, tenantId));
    await db.delete(customers).where(eq(customers.tenantId, tenantId));
    await db.delete(extras).where(eq(extras.tenantId, tenantId));
    await db.delete(mixes).where(eq(mixes.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

async function seedFixture(tenantId: string) {
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;
  if (!db) throw new Error("DATABASE_URL required.");

  const customerId = `cust_${tenantId}`;
  const mixId = `mix_${tenantId}`;
  const extraId = `ext_${tenantId}`;
  const ts = new Date();

  await db.insert(customers).values({
    id: customerId,
    tenantId,
    code: `CUST-${tenantId.slice(-4).toUpperCase()}`,
    name: "Acme Concrete",
    customerType: "contractor",
    createdAt: ts,
    updatedAt: ts,
  });
  await db.insert(mixes).values({
    id: mixId,
    tenantId,
    code: `MIX-${tenantId.slice(-4).toUpperCase()}`,
    name: "4000psi pump",
    specs: makeConcreteSpecs(),
    createdAt: ts,
    updatedAt: ts,
  });
  await db.insert(extras).values({
    id: extraId,
    tenantId,
    code: `EXT-${tenantId.slice(-4).toUpperCase()}`,
    name: "Environmental fee",
    extraType: "fee",
    scope: "load",
    status: "active",
    calcMethod: "flat",
    calcRate: "8.0000",
    trigger: "manual",
    createdAt: ts,
    updatedAt: ts,
  });

  return { clients, customerId, mixId, extraId };
}

test("project-config.create writes project + lines + prices atomically (1 tx, 3 tables)", async () => {
  const tenantId = makeTenantId();
  const { clients, customerId, mixId } = await seedFixture(tenantId);
  const projectRepo = createProjectConfigRepository(clients);

  try {
    const projectId = `project_${tenantId}`;
    const lineId = `pln_${tenantId}_1`;
    const priceId = `prc_${tenantId}_1`;

    await projectRepo.create(
      projectId,
      tenantId,
      "PRJ-TEST-001",
      {
        name: "Atomic Test Project",
        customerId,
        status: "active",
        siteAddress: { street: "1 Main St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
        deliveredVolumeYd: 0,
        isDotJob: false,
        isPrevailingWage: false,
        startDate: "2026-04-01",
        lines: [
          {
            lineType: "mix",
            productId: mixId,
            committedQty: 500,
            committedUnit: "yd",
            committedUnitPrice: 145.0,
            sourcePriceScope: "override",
            notes: "Foundation",
          },
        ],
      },
      [{ id: lineId, priceId, input: {
        lineType: "mix",
        productId: mixId,
        committedQty: 500,
        committedUnit: "yd",
        committedUnitPrice: 145.0,
        sourcePriceScope: "override",
        notes: "Foundation",
      } }],
      "test_user",
    );

    const db = clients.database.db!;
    const [proj] = await db.select().from(projects).where(eq(projects.id, projectId));
    const [line] = await db.select().from(projectLines).where(eq(projectLines.id, lineId));
    const [price] = await db
      .select()
      .from(prices)
      .where(and(
        eq(prices.tenantId, tenantId),
        eq(prices.scope, "project"),
        eq(prices.scopeId, projectId),
      ));

    assert.equal(proj?.id, projectId);
    assert.equal(line?.lineNo, 1);
    assert.equal(line?.committedQty, "500.00");
    assert.equal(line?.committedUnitPrice, "145.00");
    assert.equal(price?.pricePerUnit, "145.00");
    assert.equal(price?.productId, mixId);
    assert.equal(price?.scope, "project");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("projectLine.update bumps committed price + syncs matching prices row", async () => {
  const tenantId = makeTenantId();
  const { clients, customerId, mixId } = await seedFixture(tenantId);
  const projectRepo = createProjectConfigRepository(clients);
  const lineRepo = createProjectLineConfigRepository(clients);

  try {
    const projectId = `project_${tenantId}`;
    const lineId = `pln_${tenantId}_u1`;
    const priceId = `prc_${tenantId}_u1`;

    const lineInput = {
      lineType: "mix" as const,
      productId: mixId,
      committedQty: 500,
      committedUnit: "yd",
      committedUnitPrice: 145.0,
      sourcePriceScope: "override" as const,
      notes: null,
    };

    await projectRepo.create(
      projectId, tenantId, "PRJ-TEST-002",
      {
        name: "Update Test", customerId,
        status: "active",
        siteAddress: { street: "1 Main St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
        deliveredVolumeYd: 0, isDotJob: false, isPrevailingWage: false, lines: [lineInput],
      },
      [{ id: lineId, priceId, input: lineInput }],
      null,
    );

    // Update the price
    const updated = await lineRepo.update(lineId, tenantId, {
      committedUnitPrice: 142.5,
      reason: "Renegotiated mid-bid",
    });
    assert.equal(updated?.committedUnitPrice, 142.5);
    assert.equal(updated?.sourcePriceScope, "override");

    // Matching prices row reflects the new rate
    const db = clients.database.db!;
    const [price] = await db
      .select()
      .from(prices)
      .where(and(
        eq(prices.tenantId, tenantId),
        eq(prices.scope, "project"),
        eq(prices.scopeId, projectId),
        eq(prices.productId, mixId),
        eq(prices.status, "active"),
        isNull(prices.deletedAt),
      ));
    assert.equal(price?.pricePerUnit, "142.50");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("projectLine.add and update sync extra lines as calc-rate project prices", async () => {
  const tenantId = makeTenantId();
  const { clients, customerId, extraId } = await seedFixture(tenantId);
  const projectRepo = createProjectConfigRepository(clients);
  const lineRepo = createProjectLineConfigRepository(clients);

  try {
    const projectId = `project_${tenantId}`;
    const lineId = `pln_${tenantId}_extra`;
    const priceId = `prc_${tenantId}_extra`;

    await projectRepo.create(
      projectId,
      tenantId,
      "PRJ-TEST-EXTRA",
      {
        name: "Extra Line Test",
        customerId,
        status: "active",
        siteAddress: { street: "1 Main St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
        deliveredVolumeYd: 0,
        isDotJob: false,
        isPrevailingWage: false,
        startDate: "2026-04-01",
        lines: [],
      },
      [],
      null,
    );

    await lineRepo.add(
      lineId,
      priceId,
      { tenantId, projectId, effectiveFrom: new Date("2026-04-01T00:00:00.000Z"), createdBy: null },
      {
        lineType: "extra",
        productId: extraId,
        committedQty: null,
        committedUnit: "load",
        committedUnitPrice: 10,
        sourcePriceScope: "override",
        notes: null,
      },
    );

    const db = clients.database.db!;
    const [createdPrice] = await db
      .select()
      .from(prices)
      .where(and(
        eq(prices.tenantId, tenantId),
        eq(prices.scope, "project"),
        eq(prices.scopeId, projectId),
        eq(prices.productType, "extra"),
        eq(prices.productId, extraId),
        eq(prices.status, "active"),
        isNull(prices.deletedAt),
      ));

    assert.ok(createdPrice);
    assert.equal(createdPrice?.pricePerUnit, null);
    assert.equal(createdPrice?.calcRate, "10.0000");
    assert.equal(createdPrice?.calcMethod, "flat");
    assert.equal(createdPrice?.calcThreshold, null);

    const updated = await lineRepo.update(lineId, tenantId, {
      committedUnitPrice: 12.5,
      reason: "Updated project fee",
    });
    assert.equal(updated?.committedUnitPrice, 12.5);

    const [updatedPrice] = await db
      .select()
      .from(prices)
      .where(eq(prices.id, createdPrice.id));
    assert.equal(updatedPrice?.pricePerUnit, null);
    assert.equal(updatedPrice?.calcRate, "12.5000");
    assert.equal(updatedPrice?.calcMethod, "flat");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("projectLine.update enforces committed_qty floor (>= delivered_qty)", async () => {
  const tenantId = makeTenantId();
  const { clients, customerId, mixId } = await seedFixture(tenantId);
  const projectRepo = createProjectConfigRepository(clients);
  const lineRepo = createProjectLineConfigRepository(clients);

  try {
    const projectId = `project_${tenantId}`;
    const lineId = `pln_${tenantId}_floor`;
    const priceId = `prc_${tenantId}_floor`;

    const lineInput = {
      lineType: "mix" as const,
      productId: mixId,
      committedQty: 500,
      committedUnit: "yd",
      committedUnitPrice: 145.0,
      sourcePriceScope: "override" as const,
      notes: null,
    };

    await projectRepo.create(
      projectId, tenantId, "PRJ-TEST-003",
      {
        name: "Floor Test", customerId,
        status: "active",
        siteAddress: { street: "1 Main St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
        deliveredVolumeYd: 0, isDotJob: false, isPrevailingWage: false, lines: [lineInput],
      },
      [{ id: lineId, priceId, input: lineInput }],
      null,
    );

    // Pretend 200 yd delivered
    await lineRepo.bumpDeliveredQty(lineId, tenantId, 200);

    // Cannot drop committed below delivered
    await assert.rejects(
      () => lineRepo.update(lineId, tenantId, { committedQty: 150, reason: "bad reduction" }),
      /committed_qty.*cannot be less than delivered_qty/,
    );

    // But >=200 is fine
    const ok = await lineRepo.update(lineId, tenantId, { committedQty: 250, reason: "scoped down" });
    assert.equal(ok?.committedQty, 250);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("projectLine.cancel sets status='cancelled' and retires matching prices row", async () => {
  const tenantId = makeTenantId();
  const { clients, customerId, mixId } = await seedFixture(tenantId);
  const projectRepo = createProjectConfigRepository(clients);
  const lineRepo = createProjectLineConfigRepository(clients);

  try {
    const projectId = `project_${tenantId}`;
    const lineId = `pln_${tenantId}_c1`;
    const priceId = `prc_${tenantId}_c1`;

    const lineInput = {
      lineType: "mix" as const,
      productId: mixId,
      committedQty: 100,
      committedUnit: "yd",
      committedUnitPrice: 150.0,
      sourcePriceScope: "override" as const,
      notes: null,
    };

    await projectRepo.create(
      projectId, tenantId, "PRJ-TEST-004",
      {
        name: "Cancel Test", customerId,
        status: "active",
        siteAddress: { street: "1 Main St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
        deliveredVolumeYd: 0, isDotJob: false, isPrevailingWage: false, lines: [lineInput],
      },
      [{ id: lineId, priceId, input: lineInput }],
      null,
    );

    const cancelled = await lineRepo.cancel(lineId, tenantId);
    assert.equal(cancelled?.status, "cancelled");

    const db = clients.database.db!;
    const [price] = await db
      .select()
      .from(prices)
      .where(and(
        eq(prices.tenantId, tenantId),
        eq(prices.scope, "project"),
        eq(prices.scopeId, projectId),
        eq(prices.productId, mixId),
      ));
    // effective_to set means the price was retired
    assert.ok(price?.effectiveTo, "expected prices.effective_to to be set on cancel");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("syncLineToPricesInTx upserts: re-creating same product+project does not duplicate prices", async () => {
  const tenantId = makeTenantId();
  const { clients, customerId, mixId } = await seedFixture(tenantId);
  const projectRepo = createProjectConfigRepository(clients);
  const lineRepo = createProjectLineConfigRepository(clients);

  try {
    const projectId = `project_${tenantId}`;
    const lineInput = {
      lineType: "mix" as const,
      productId: mixId,
      committedQty: 100,
      committedUnit: "yd",
      committedUnitPrice: 150.0,
      sourcePriceScope: "override" as const,
      notes: null,
    };

    await projectRepo.create(
      projectId, tenantId, "PRJ-TEST-005",
      {
        name: "Dedup Test", customerId,
        status: "active",
        siteAddress: { street: "1 Main St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
        deliveredVolumeYd: 0, isDotJob: false, isPrevailingWage: false, lines: [lineInput],
      },
      [{ id: `pln_${tenantId}_d1`, priceId: `prc_${tenantId}_d1`, input: lineInput }],
      null,
    );

    // Add a second line for the SAME product on the same project (e.g. amendment)
    await lineRepo.add(
      `pln_${tenantId}_d2`,
      `prc_${tenantId}_d2`,
      { tenantId, projectId, effectiveFrom: new Date(), createdBy: null },
      { ...lineInput, committedUnitPrice: 160.0 },
    );

    // Should still be exactly ONE active project-scope price for (project, product)
    const db = clients.database.db!;
    const activePrices = await db
      .select()
      .from(prices)
      .where(and(
        eq(prices.tenantId, tenantId),
        eq(prices.scope, "project"),
        eq(prices.scopeId, projectId),
        eq(prices.productId, mixId),
        eq(prices.status, "active"),
        isNull(prices.deletedAt),
      ));
    assert.equal(activePrices.length, 1, "expected upsert behavior — only 1 active price per (project, product)");
    assert.equal(activePrices[0].pricePerUnit, "160.00", "expected price to reflect latest line's rate");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
