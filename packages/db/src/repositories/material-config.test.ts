import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients, type DatabaseClients } from "../client";
import { materials, plantMaterials } from "../schema";
import { createMaterialConfigRepository, createPlantMaterialRepository } from "./material-config";

/**
 * Catalog + plant-assignment CRUD and soft-delete coverage for materials.
 * Exercises the no-hard-delete invariant: softDelete frees the unique key for reuse.
 * Requires a live database (pnpm db:up && pnpm db:migrate). Run via pnpm test:db.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";

function makeTenantId() {
  return `test_material_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function db(clients: DatabaseClients) {
  const handle = clients.database.db;
  if (!handle) throw new Error("DATABASE_URL required for material-config tests.");
  return handle;
}

async function cleanupTenant(tenantId: string) {
  const clients = createDatabaseClients({ DATABASE_URL });
  try {
    await db(clients).delete(plantMaterials).where(eq(plantMaterials.tenantId, tenantId));
    await db(clients).delete(materials).where(eq(materials.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

function materialInput(overrides: Record<string, unknown> = {}) {
  return {
    code: "CEM-I",
    name: "Type I Cement",
    materialType: "cement" as const,
    batchUom: "lb",
    inventoryUom: "ton",
    dosageUom: "lb",
    purchaseUom: "ton",
    properties: null,
    status: "active" as const,
    sortOrder: 0,
    ...overrides,
  };
}

test("material-config: create + getById, soft-delete frees the code for reuse", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const repo = createMaterialConfigRepository(clients);
  try {
    const created = await repo.create("mat_a", tenantId, materialInput());
    assert.equal(created.code, "CEM-I");
    assert.equal((await repo.getById("mat_a", tenantId))?.id, "mat_a");

    // Duplicate active code rejected.
    await assert.rejects(() => repo.create("mat_b", tenantId, materialInput()));

    // Soft-delete hides it and frees the code (partial unique index).
    assert.equal(await repo.softDelete("mat_a", tenantId), true);
    assert.equal(await repo.getById("mat_a", tenantId), null);
    const recreated = await repo.create("mat_b", tenantId, materialInput());
    assert.equal(recreated.code, "CEM-I");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("material-config: plant-material assignment soft-deletes and frees (plant, material) for reuse", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const materialRepo = createMaterialConfigRepository(clients);
  const plantMaterialRepo = createPlantMaterialRepository(clients);
  try {
    const material = await materialRepo.create("mat_a", tenantId, materialInput());
    const assignment = { plantId: "plt_1", materialId: material.id, costPerUnit: 110.5 };

    const created = await plantMaterialRepo.create("pm_a", tenantId, assignment);
    assert.equal(created.costPerUnit, 110.5);
    assert.equal(typeof created.costPerUnit, "number");
    assert.equal((await plantMaterialRepo.listByPlant("plt_1", tenantId)).length, 1);

    // Soft-delete: no hard delete; row disappears from reads.
    assert.equal(await plantMaterialRepo.delete("pm_a", tenantId), true);
    assert.equal(await plantMaterialRepo.getById("pm_a", tenantId), null);
    assert.equal((await plantMaterialRepo.listByPlant("plt_1", tenantId)).length, 0);

    // Same (plant, material) can be re-assigned after soft-delete.
    const recreated = await plantMaterialRepo.create("pm_b", tenantId, assignment);
    assert.equal(recreated.plantId, "plt_1");
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
