import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import type { PriceProductType, PriceScope } from "@dcop/types";
import type { DcopDatabase } from "../client";

/**
 * Shared price sync helpers for dual-write from legacy entity repositories.
 * Uses raw SQL for upserts because the prices table has a partial unique index
 * with COALESCE and WHERE deleted_at IS NULL that Drizzle's onConflictDoUpdate
 * cannot target.
 */

const LEGACY_EFFECTIVE_FROM = "2020-01-01";

type SqlExecutor = Pick<DcopDatabase, "execute">;

function genPriceId(): string {
  return `prc_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/**
 * Upsert or soft-delete the base-scope price for a mix.
 */
export async function syncMixBasePrice(
  db: SqlExecutor,
  tenantId: string,
  mixId: string,
  pricePerUnit: number | null,
): Promise<void> {
  if (pricePerUnit == null) {
    // Soft-delete the base-scope price if it exists
    await db.execute(sql`
      UPDATE prices SET deleted_at = NOW(), updated_at = NOW()
      WHERE tenant_id = ${tenantId}
        AND product_type = 'mix'
        AND product_id = ${mixId}
        AND scope = 'base'
        AND scope_id IS NULL
        AND effective_from = ${LEGACY_EFFECTIVE_FROM}::date
        AND deleted_at IS NULL
    `);
    return;
  }
  await db.execute(sql`
    INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
      price_per_unit, effective_from, status, created_at, updated_at)
    VALUES (${genPriceId()}, ${tenantId}, 'mix', ${mixId}, 'base', NULL,
      ${String(pricePerUnit)}, ${LEGACY_EFFECTIVE_FROM}::date, 'active', NOW(), NOW())
    ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
      WHERE deleted_at IS NULL
    DO UPDATE SET price_per_unit = ${String(pricePerUnit)}, updated_at = NOW()
  `);
}

/**
 * Upsert or soft-delete the plant-scope price for a mix at a specific plant.
 */
export async function syncPlantMixPrice(
  db: SqlExecutor,
  tenantId: string,
  mixId: string,
  plantId: string,
  pricePerUnit: number | null,
): Promise<void> {
  if (pricePerUnit == null) {
    await db.execute(sql`
      UPDATE prices SET deleted_at = NOW(), updated_at = NOW()
      WHERE tenant_id = ${tenantId}
        AND product_type = 'mix'
        AND product_id = ${mixId}
        AND scope = 'plant'
        AND scope_id = ${plantId}
        AND effective_from = ${LEGACY_EFFECTIVE_FROM}::date
        AND deleted_at IS NULL
    `);
    return;
  }
  await db.execute(sql`
    INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
      price_per_unit, effective_from, status, created_at, updated_at)
    VALUES (${genPriceId()}, ${tenantId}, 'mix', ${mixId}, 'plant', ${plantId},
      ${String(pricePerUnit)}, ${LEGACY_EFFECTIVE_FROM}::date, 'active', NOW(), NOW())
    ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
      WHERE deleted_at IS NULL
    DO UPDATE SET price_per_unit = ${String(pricePerUnit)}, updated_at = NOW()
  `);
}

/**
 * Upsert the base-scope price for an additive.
 */
export async function syncAdditiveBasePrice(
  db: SqlExecutor,
  tenantId: string,
  additiveId: string,
  pricePerUnit: number,
): Promise<void> {
  await db.execute(sql`
    INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
      price_per_unit, effective_from, status, created_at, updated_at)
    VALUES (${genPriceId()}, ${tenantId}, 'additive', ${additiveId}, 'base', NULL,
      ${String(pricePerUnit)}, ${LEGACY_EFFECTIVE_FROM}::date, 'active', NOW(), NOW())
    ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
      WHERE deleted_at IS NULL
    DO UPDATE SET price_per_unit = ${String(pricePerUnit)}, updated_at = NOW()
  `);
}

/**
 * Upsert the base-scope price for an extra.
 */
export async function syncExtraBasePrice(
  db: SqlExecutor,
  tenantId: string,
  extraId: string,
  calcRate: number,
  calcMethod: string,
  calcThreshold: number | null,
): Promise<void> {
  const thresholdVal = calcThreshold != null ? String(calcThreshold) : null;
  await db.execute(sql`
    INSERT INTO prices (id, tenant_id, product_type, product_id, scope, scope_id,
      calc_rate, calc_method, calc_threshold, effective_from, status, created_at, updated_at)
    VALUES (${genPriceId()}, ${tenantId}, 'extra', ${extraId}, 'base', NULL,
      ${String(calcRate)}, ${calcMethod}, ${thresholdVal}, ${LEGACY_EFFECTIVE_FROM}::date, 'active', NOW(), NOW())
    ON CONFLICT (tenant_id, product_type, product_id, scope, COALESCE(scope_id, ''), COALESCE(min_quantity::text, ''), effective_from)
      WHERE deleted_at IS NULL
    DO UPDATE SET calc_rate = ${String(calcRate)}, calc_method = ${calcMethod},
      calc_threshold = ${thresholdVal}, updated_at = NOW()
  `);
}

/**
 * Retire all unified prices for a deleted product entity.
 */
export async function retireUnifiedPricesByProduct(
  db: SqlExecutor,
  tenantId: string,
  productType: PriceProductType,
  productId: string,
): Promise<void> {
  await db.execute(sql`
    UPDATE prices
    SET deleted_at = NOW(), updated_at = NOW()
    WHERE tenant_id = ${tenantId}
      AND product_type = ${productType}
      AND product_id = ${productId}
      AND deleted_at IS NULL
  `);
}

/**
 * Retire unified prices that belong to a deleted scope entity.
 */
export async function retireUnifiedPricesByScope(
  db: SqlExecutor,
  tenantId: string,
  scope: Exclude<PriceScope, "base">,
  scopeId: string,
): Promise<void> {
  await db.execute(sql`
    UPDATE prices
    SET deleted_at = NOW(), updated_at = NOW()
    WHERE tenant_id = ${tenantId}
      AND scope = ${scope}
      AND scope_id = ${scopeId}
      AND deleted_at IS NULL
  `);
}

/**
 * Retire unified prices for a product at a specific scope entity.
 */
export async function retireUnifiedPricesByProductScope(
  db: SqlExecutor,
  tenantId: string,
  productType: PriceProductType,
  productId: string,
  scope: Exclude<PriceScope, "base">,
  scopeId: string,
): Promise<void> {
  await db.execute(sql`
    UPDATE prices
    SET deleted_at = NOW(), updated_at = NOW()
    WHERE tenant_id = ${tenantId}
      AND product_type = ${productType}
      AND product_id = ${productId}
      AND scope = ${scope}
      AND scope_id = ${scopeId}
      AND deleted_at IS NULL
  `);
}
