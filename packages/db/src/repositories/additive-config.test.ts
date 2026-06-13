import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients, type DatabaseClients } from "../client";
import { additives, prices } from "../schema";
import { createAdditiveConfigRepository } from "./additive-config";

/**
 * Catalog CRUD + soft-delete coverage for the additives config repository.
 * Requires a live database (pnpm db:up && pnpm db:migrate). Run via pnpm test:db.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";

function makeTenantId() {
  return `test_additive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function db(clients: DatabaseClients) {
  const handle = clients.database.db;
  if (!handle) throw new Error("DATABASE_URL required for additive-config tests.");
  return handle;
}

async function cleanupTenant(tenantId: string) {
  const clients = createDatabaseClients({ DATABASE_URL });
  try {
    await db(clients).delete(prices).where(eq(prices.tenantId, tenantId));
    await db(clients).delete(additives).where(eq(additives.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

function additiveInput(overrides: Record<string, unknown> = {}) {
  return {
    code: "WRDA",
    name: "Water Reducer",
    status: "active" as const,
    unitOfMeasure: "oz",
    pricePerUnit: 3.25,
    defaultMaterialId: null,
    compatibleMixIds: null,
    affectsDrumTime: false,
    sortOrder: 0,
    ...overrides,
  };
}

test("additive-config: create + getById round-trips with numeric coercion", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createAdditiveConfigRepository(clients);
  try {
    const created = await repo.create("add_a", tenantId, additiveInput());
    assert.equal(created.code, "WRDA");
    assert.equal(created.pricePerUnit, 3.25);
    assert.equal(typeof created.pricePerUnit, "number");

    const fetched = await repo.getById("add_a", tenantId);
    assert.equal(fetched?.id, "add_a");
    assert.equal(await repo.getById("add_a", `${tenantId}_other`), null);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("additive-config: duplicate (tenant, code) is rejected", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createAdditiveConfigRepository(clients);
  try {
    await repo.create("add_a", tenantId, additiveInput());
    await assert.rejects(() => repo.create("add_b", tenantId, additiveInput()));
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("additive-config: soft-delete hides the row and frees the code for reuse", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createAdditiveConfigRepository(clients);
  try {
    await repo.create("add_a", tenantId, additiveInput());
    assert.equal(await repo.softDelete("add_a", tenantId), true);
    assert.equal(await repo.getById("add_a", tenantId), null);

    const recreated = await repo.create("add_b", tenantId, additiveInput());
    assert.equal(recreated.code, "WRDA");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
