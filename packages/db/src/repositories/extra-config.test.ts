import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients, type DatabaseClients } from "../client";
import { extras, prices } from "../schema";
import { createExtraConfigRepository } from "./extra-config";

/**
 * Catalog CRUD + soft-delete coverage for the extras config repository.
 * Requires a live database (pnpm db:up && pnpm db:migrate). Run via pnpm test:db.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";

function makeTenantId() {
  return `test_extra_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function db(clients: DatabaseClients) {
  const handle = clients.database.db;
  if (!handle) throw new Error("DATABASE_URL required for extra-config tests.");
  return handle;
}

async function cleanupTenant(tenantId: string) {
  const clients = createDatabaseClients({ DATABASE_URL });
  try {
    await db(clients).delete(prices).where(eq(prices.tenantId, tenantId));
    await db(clients).delete(extras).where(eq(extras.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

function extraInput(overrides: Record<string, unknown> = {}) {
  return {
    code: "ENV-FEE",
    name: "Environmental Fee",
    extraType: "fee" as const,
    scope: "load" as const,
    status: "active" as const,
    calcMethod: "flat" as const,
    calcRate: 12.5,
    calcThreshold: null,
    trigger: "manual" as const,
    waivable: true,
    sortOrder: 0,
    ...overrides,
  };
}

test("extra-config: create + getById round-trips with numeric coercion", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createExtraConfigRepository(clients);
  try {
    const created = await repo.create("ext_a", tenantId, extraInput());
    assert.equal(created.code, "ENV-FEE");
    assert.equal(created.calcRate, 12.5);
    assert.equal(typeof created.calcRate, "number");

    const fetched = await repo.getById("ext_a", tenantId);
    assert.equal(fetched?.id, "ext_a");
    // Tenant isolation: a different tenant cannot see it.
    assert.equal(await repo.getById("ext_a", `${tenantId}_other`), null);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("extra-config: duplicate (tenant, code) is rejected", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createExtraConfigRepository(clients);
  try {
    await repo.create("ext_a", tenantId, extraInput());
    await assert.rejects(() => repo.create("ext_b", tenantId, extraInput()));
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("extra-config: soft-delete hides the row and frees the code for reuse", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createExtraConfigRepository(clients);
  try {
    await repo.create("ext_a", tenantId, extraInput());
    assert.equal(await repo.softDelete("ext_a", tenantId), true);
    assert.equal(await repo.getById("ext_a", tenantId), null);

    // Partial unique index must allow re-creating the same code after soft-delete.
    const recreated = await repo.create("ext_b", tenantId, extraInput());
    assert.equal(recreated.code, "ENV-FEE");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
