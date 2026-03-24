import { and, asc, desc, eq, gt, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";

import type {
  Price,
  PriceCatalogPage,
  PriceCatalogQueryInput,
  PriceCatalogRow,
  PriceCatalogSummary,
  PriceCreateInput,
  PriceProductType,
  PriceScope,
  PriceUpdateInput,
  ResolvedPrice,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients, type DcopDatabase } from "../client";
import { additives, areas, customers, extras, jobs, mixes, plantMixes, plants, prices } from "../schema";
import type { ListOptions } from "./mappers";
import {
  normalizePriceScopeChain,
  type PriceScopeChainEntry,
  selectResolvedPriceCandidate,
} from "./price-rules";

function mapPrice(row: typeof prices.$inferSelect): Price {
  return {
    id: row.id,
    tenantId: row.tenantId,
    productType: row.productType as Price["productType"],
    productId: row.productId,
    scope: row.scope as Price["scope"],
    scopeId: row.scopeId,
    pricePerUnit: row.pricePerUnit != null ? Number(row.pricePerUnit) : null,
    calcRate: row.calcRate != null ? Number(row.calcRate) : null,
    calcMethod: row.calcMethod,
    calcThreshold: row.calcThreshold != null ? Number(row.calcThreshold) : null,
    waived: row.waived,
    minQuantity: row.minQuantity != null ? Number(row.minQuantity) : null,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
    status: row.status as Price["status"],
    notes: row.notes,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

const productNameExpr = sql<string>`coalesce(
  case
    when ${prices.productType} = 'mix' then ${mixes.code} || ' — ' || ${mixes.name}
    when ${prices.productType} = 'additive' then ${additives.code} || ' — ' || ${additives.name}
    when ${prices.productType} = 'extra' then ${extras.code} || ' — ' || ${extras.name}
    else null
  end,
  ${prices.productId}
)`;

const scopeEntityNameExpr = sql<string | null>`case
  when ${prices.scope} = 'base' then null
  else coalesce(
    case
      when ${prices.scope} = 'area' then ${areas.name}
      when ${prices.scope} = 'plant' then ${plants.name}
      when ${prices.scope} = 'customer' then ${customers.name}
      when ${prices.scope} = 'job' then ${jobs.code} || ' — ' || ${jobs.name}
      else null
    end,
    ${prices.scopeId}
  )
end`;

const scopeRankExpr = sql<number>`case
  when ${prices.scope} = 'base' then 0
  when ${prices.scope} = 'area' then 1
  when ${prices.scope} = 'plant' then 2
  when ${prices.scope} = 'customer' then 3
  when ${prices.scope} = 'job' then 4
  else 5
end`;

const scopeEntityNullRankExpr = sql<number>`case
  when ${scopeEntityNameExpr} is null then 0
  else 1
end`;

const minQuantityNullRankExpr = sql<number>`case
  when ${prices.minQuantity} is null then 0
  else 1
end`;

function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function buildCatalogConditions(tenantId: string, input: PriceCatalogQueryInput) {
  const conditions = [eq(prices.tenantId, tenantId), isNull(prices.deletedAt)];

  if (input.productTypes?.length) {
    conditions.push(inArray(prices.productType, input.productTypes));
  }

  if (input.scopes?.length) {
    conditions.push(inArray(prices.scope, input.scopes));
  }

  if (input.statuses?.length) {
    conditions.push(inArray(prices.status, input.statuses));
  }

  if (input.search) {
    const pattern = `%${escapeLikeQuery(input.search.toLowerCase())}%`;
    conditions.push(
      or(
        sql`lower(${productNameExpr}) like ${pattern} escape '\'`,
        sql`lower(coalesce(${scopeEntityNameExpr}, '')) like ${pattern} escape '\'`,
        sql`lower(coalesce(${prices.notes}, '')) like ${pattern} escape '\'`,
        sql`lower(${prices.productType}) like ${pattern} escape '\'`,
        sql`lower(${prices.scope}) like ${pattern} escape '\'`,
      )!,
    );
  }

  return conditions;
}

function mapPriceCatalogRow(row: {
  price: typeof prices.$inferSelect;
  productName: string;
  scopeEntityName: string | null;
}): PriceCatalogRow {
  const price = mapPrice(row.price);
  return {
    ...price,
    productName: row.productName,
    scopeEntityName: row.scopeEntityName,
  };
}

/* ------------------------------------------------------------------ */
/*  Legacy fallback — reads from old pricing columns when no prices    */
/*  row exists. Returns a synthetic ResolvedPrice.                     */
/* ------------------------------------------------------------------ */

const LEGACY_SENTINEL = new Date("2020-01-01");

function makeLegacyPrice(
  tenantId: string,
  productType: PriceProductType,
  productId: string,
  scope: PriceScope,
  scopeId: string | null,
  searchedChain: PriceScopeChainEntry[],
  fields: { pricePerUnit?: number | null; calcRate?: number | null; calcMethod?: string | null; calcThreshold?: number | null },
): ResolvedPrice {
  const now = new Date();
  return {
    price: {
      id: "legacy",
      tenantId,
      productType,
      productId,
      scope,
      scopeId,
      pricePerUnit: fields.pricePerUnit ?? null,
      calcRate: fields.calcRate ?? null,
      calcMethod: fields.calcMethod ?? null,
      calcThreshold: fields.calcThreshold ?? null,
      waived: false,
      minQuantity: null,
      effectiveFrom: LEGACY_SENTINEL,
      effectiveTo: null,
      status: "active" as const,
      notes: null,
      createdBy: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    resolutionSource: "legacy",
    matchedScope: scope,
    searchedScopes: searchedChain.map((entry) => entry.scope),
    searchedChain: searchedChain.map((entry) => ({ scope: entry.scope, scopeId: entry.scopeId })),
  };
}

async function resolveLegacyPrice(
  db: DcopDatabase,
  tenantId: string,
  productType: PriceProductType,
  productId: string,
  scopeChain: PriceScopeChainEntry[],
): Promise<ResolvedPrice | null> {
  if (productType === "mix") {
    // Walk scope chain: try plant first, then base
    for (const entry of scopeChain) {
      if (entry.scope === "plant" && entry.scopeId) {
        const [pm] = await db
          .select({ plantPricePerUnit: plantMixes.plantPricePerUnit, plantId: plantMixes.plantId })
          .from(plantMixes)
          .where(and(eq(plantMixes.mixId, productId), eq(plantMixes.plantId, entry.scopeId), eq(plantMixes.tenantId, tenantId)))
          .limit(1);
        if (pm?.plantPricePerUnit != null) {
          return makeLegacyPrice(tenantId, "mix", productId, "plant", entry.scopeId, scopeChain, {
            pricePerUnit: Number(pm.plantPricePerUnit),
          });
        }
      }
    }
    // Fall back to mix list price
    const [mix] = await db
      .select({ listPricePerUnit: mixes.listPricePerUnit })
      .from(mixes)
      .where(and(eq(mixes.id, productId), eq(mixes.tenantId, tenantId), isNull(mixes.deletedAt)))
      .limit(1);
    if (mix?.listPricePerUnit != null) {
      return makeLegacyPrice(tenantId, "mix", productId, "base", null, scopeChain, {
        pricePerUnit: Number(mix.listPricePerUnit),
      });
    }
  }

  if (productType === "additive") {
    const [add] = await db
      .select({ pricePerUnit: additives.pricePerUnit })
      .from(additives)
      .where(and(eq(additives.id, productId), eq(additives.tenantId, tenantId), isNull(additives.deletedAt)))
      .limit(1);
    if (add?.pricePerUnit != null) {
      return makeLegacyPrice(tenantId, "additive", productId, "base", null, scopeChain, {
        pricePerUnit: Number(add.pricePerUnit),
      });
    }
  }

  if (productType === "extra") {
    const [ext] = await db
      .select({ calcRate: extras.calcRate, calcMethod: extras.calcMethod, calcThreshold: extras.calcThreshold })
      .from(extras)
      .where(and(eq(extras.id, productId), eq(extras.tenantId, tenantId), isNull(extras.deletedAt)))
      .limit(1);
    if (ext?.calcRate != null) {
      return makeLegacyPrice(tenantId, "extra", productId, "base", null, scopeChain, {
        calcRate: Number(ext.calcRate),
        calcMethod: ext.calcMethod,
        calcThreshold: ext.calcThreshold != null ? Number(ext.calcThreshold) : null,
      });
    }
  }

  return null;
}

export interface PriceConfigRepository {
  getById(priceId: string, tenantId: string): Promise<Price | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Price[]>;
  listCatalogPage(tenantId: string, input: PriceCatalogQueryInput): Promise<PriceCatalogPage>;
  getCatalogSummary(tenantId: string): Promise<PriceCatalogSummary>;
  listByScope(tenantId: string, scope: PriceScope, scopeId: string | null): Promise<Price[]>;
  listByProduct(tenantId: string, productType: PriceProductType, productId: string): Promise<Price[]>;
  listByCustomer(tenantId: string, customerId: string): Promise<Price[]>;
  listByJob(tenantId: string, jobId: string): Promise<Price[]>;
  findOverlappingActivePrice(
    tenantId: string,
    data: {
      productType: PriceProductType;
      productId: string;
      scope: PriceScope;
      scopeId: string | null;
      minQuantity: number | null;
      effectiveFrom: Date;
      effectiveTo: Date | null;
    },
    excludePriceId?: string,
  ): Promise<Price | null>;
  resolvePrice(
    tenantId: string,
    productType: PriceProductType,
    productId: string,
    scopeChain: Array<{ scope: PriceScope; scopeId: string | null }>,
    orderDate: Date,
    quantity?: number,
  ): Promise<ResolvedPrice | null>;
  create(id: string, tenantId: string, data: PriceCreateInput, createdBy?: string): Promise<Price>;
  bulkCreate(
    tenantId: string,
    items: Array<{ id: string; data: PriceCreateInput }>,
    createdBy?: string,
  ): Promise<Price[]>;
  update(priceId: string, tenantId: string, data: PriceUpdateInput): Promise<Price | null>;
  softDelete(priceId: string, tenantId: string): Promise<boolean>;
}

export function createPriceConfigRepository(clients: DatabaseClients): PriceConfigRepository {
  return {
    async getById(priceId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(prices)
        .where(and(eq(prices.id, priceId), eq(prices.tenantId, tenantId), isNull(prices.deletedAt)))
        .limit(1);
      return row ? mapPrice(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(prices.tenantId, tenantId), isNull(prices.deletedAt)];
      if (options?.cursor) conditions.push(gt(prices.id, options.cursor));
      let query = db
        .select()
        .from(prices)
        .where(and(...conditions))
        .orderBy(asc(prices.productType), asc(prices.scope), asc(prices.effectiveFrom));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapPrice);
    },

    async listCatalogPage(tenantId, input) {
      const db = requireDatabase(clients);
      const page = Math.max(input.page, 1);
      const pageSize = input.pageSize;
      const offset = (page - 1) * pageSize;
      const conditions = buildCatalogConditions(tenantId, input);

      const [countRow] = await db
        .select({
          totalItems: sql<number>`count(*)::int`,
        })
        .from(prices)
        .leftJoin(
          mixes,
          and(
            eq(prices.productType, "mix"),
            eq(prices.productId, mixes.id),
            eq(mixes.tenantId, tenantId),
            isNull(mixes.deletedAt),
          ),
        )
        .leftJoin(
          additives,
          and(
            eq(prices.productType, "additive"),
            eq(prices.productId, additives.id),
            eq(additives.tenantId, tenantId),
            isNull(additives.deletedAt),
          ),
        )
        .leftJoin(
          extras,
          and(
            eq(prices.productType, "extra"),
            eq(prices.productId, extras.id),
            eq(extras.tenantId, tenantId),
            isNull(extras.deletedAt),
          ),
        )
        .leftJoin(
          areas,
          and(
            eq(prices.scope, "area"),
            eq(prices.scopeId, areas.id),
            eq(areas.tenantId, tenantId),
            isNull(areas.deletedAt),
          ),
        )
        .leftJoin(
          plants,
          and(
            eq(prices.scope, "plant"),
            eq(prices.scopeId, plants.id),
            eq(plants.tenantId, tenantId),
            isNull(plants.deletedAt),
          ),
        )
        .leftJoin(
          customers,
          and(
            eq(prices.scope, "customer"),
            eq(prices.scopeId, customers.id),
            eq(customers.tenantId, tenantId),
            isNull(customers.deletedAt),
          ),
        )
        .leftJoin(
          jobs,
          and(
            eq(prices.scope, "job"),
            eq(prices.scopeId, jobs.id),
            eq(jobs.tenantId, tenantId),
            isNull(jobs.deletedAt),
          ),
        )
        .where(and(...conditions));

      const totalItems = Number(countRow?.totalItems ?? 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const currentPage = Math.min(page, totalPages);
      const currentOffset = (currentPage - 1) * pageSize;

      const rows = await db
        .select({
          price: prices,
          productName: productNameExpr,
          scopeEntityName: scopeEntityNameExpr,
        })
        .from(prices)
        .leftJoin(
          mixes,
          and(
            eq(prices.productType, "mix"),
            eq(prices.productId, mixes.id),
            eq(mixes.tenantId, tenantId),
            isNull(mixes.deletedAt),
          ),
        )
        .leftJoin(
          additives,
          and(
            eq(prices.productType, "additive"),
            eq(prices.productId, additives.id),
            eq(additives.tenantId, tenantId),
            isNull(additives.deletedAt),
          ),
        )
        .leftJoin(
          extras,
          and(
            eq(prices.productType, "extra"),
            eq(prices.productId, extras.id),
            eq(extras.tenantId, tenantId),
            isNull(extras.deletedAt),
          ),
        )
        .leftJoin(
          areas,
          and(
            eq(prices.scope, "area"),
            eq(prices.scopeId, areas.id),
            eq(areas.tenantId, tenantId),
            isNull(areas.deletedAt),
          ),
        )
        .leftJoin(
          plants,
          and(
            eq(prices.scope, "plant"),
            eq(prices.scopeId, plants.id),
            eq(plants.tenantId, tenantId),
            isNull(plants.deletedAt),
          ),
        )
        .leftJoin(
          customers,
          and(
            eq(prices.scope, "customer"),
            eq(prices.scopeId, customers.id),
            eq(customers.tenantId, tenantId),
            isNull(customers.deletedAt),
          ),
        )
        .leftJoin(
          jobs,
          and(
            eq(prices.scope, "job"),
            eq(prices.scopeId, jobs.id),
            eq(jobs.tenantId, tenantId),
            isNull(jobs.deletedAt),
          ),
        )
        .where(and(...conditions))
        .orderBy(
          asc(prices.productType),
          asc(productNameExpr),
          asc(scopeRankExpr),
          asc(scopeEntityNullRankExpr),
          asc(scopeEntityNameExpr),
          desc(prices.effectiveFrom),
          asc(minQuantityNullRankExpr),
          asc(prices.minQuantity),
          desc(prices.updatedAt),
          asc(prices.id),
        )
        .limit(pageSize)
        .offset(currentOffset);

      return {
        items: rows.map(mapPriceCatalogRow),
        page: currentPage,
        pageSize,
        totalItems,
        totalPages,
        hasPrevious: currentPage > 1,
        hasNext: currentPage < totalPages,
      };
    },

    async getCatalogSummary(tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select({
          totalRules: sql<number>`count(*)::int`,
          activeRules: sql<number>`coalesce(sum(case when ${prices.status} = 'active' then 1 else 0 end), 0)::int`,
          draftRules: sql<number>`coalesce(sum(case when ${prices.status} = 'draft' then 1 else 0 end), 0)::int`,
          overrideRules: sql<number>`coalesce(sum(case when ${prices.scope} <> 'base' then 1 else 0 end), 0)::int`,
          baseRules: sql<number>`coalesce(sum(case when ${prices.scope} = 'base' then 1 else 0 end), 0)::int`,
          waivedRules: sql<number>`coalesce(sum(case when ${prices.waived} then 1 else 0 end), 0)::int`,
        })
        .from(prices)
        .where(and(eq(prices.tenantId, tenantId), isNull(prices.deletedAt)));

      return {
        totalRules: Number(row?.totalRules ?? 0),
        activeRules: Number(row?.activeRules ?? 0),
        draftRules: Number(row?.draftRules ?? 0),
        overrideRules: Number(row?.overrideRules ?? 0),
        baseRules: Number(row?.baseRules ?? 0),
        waivedRules: Number(row?.waivedRules ?? 0),
      };
    },

    async listByScope(tenantId, scope, scopeId) {
      const db = requireDatabase(clients);
      const conditions = [eq(prices.tenantId, tenantId), eq(prices.scope, scope), isNull(prices.deletedAt)];
      if (scopeId) {
        conditions.push(eq(prices.scopeId, scopeId));
      } else {
        conditions.push(isNull(prices.scopeId));
      }
      const rows = await db
        .select()
        .from(prices)
        .where(and(...conditions))
        .orderBy(asc(prices.productType), asc(prices.effectiveFrom));
      return rows.map(mapPrice);
    },

    async listByProduct(tenantId, productType, productId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(prices)
        .where(
          and(
            eq(prices.tenantId, tenantId),
            eq(prices.productType, productType),
            eq(prices.productId, productId),
            isNull(prices.deletedAt),
          ),
        )
        .orderBy(asc(prices.scope), asc(prices.effectiveFrom));
      return rows.map(mapPrice);
    },

    async listByCustomer(tenantId, customerId) {
      return this.listByScope(tenantId, "customer", customerId);
    },

    async listByJob(tenantId, jobId) {
      return this.listByScope(tenantId, "job", jobId);
    },

    async findOverlappingActivePrice(tenantId, data, excludePriceId) {
      const db = requireDatabase(clients);
      const conditions = [
        eq(prices.tenantId, tenantId),
        eq(prices.productType, data.productType),
        eq(prices.productId, data.productId),
        eq(prices.scope, data.scope),
        eq(prices.status, "active"),
        isNull(prices.deletedAt),
        or(isNull(prices.effectiveTo), gte(prices.effectiveTo, data.effectiveFrom)),
      ];

      if (data.scopeId != null) {
        conditions.push(eq(prices.scopeId, data.scopeId));
      } else {
        conditions.push(isNull(prices.scopeId));
      }

      if (data.minQuantity != null) {
        conditions.push(eq(prices.minQuantity, String(data.minQuantity)));
      } else {
        conditions.push(isNull(prices.minQuantity));
      }

      if (data.effectiveTo != null) {
        conditions.push(lte(prices.effectiveFrom, data.effectiveTo));
      }

      const rows = await db
        .select()
        .from(prices)
        .where(and(...conditions))
        .orderBy(asc(prices.effectiveFrom));

      const match = rows
        .map(mapPrice)
        .find((price) => !excludePriceId || price.id !== excludePriceId);

      return match ?? null;
    },

    async resolvePrice(tenantId, productType, productId, scopeChain, orderDate, quantity) {
      const db = requireDatabase(clients);
      const normalizedScopeChain = normalizePriceScopeChain(scopeChain);

      // Build scope filter: OR of (scope = X AND scopeId = Y) for each chain entry
      const scopeFilters = normalizedScopeChain.map((s) =>
        s.scopeId
          ? and(eq(prices.scope, s.scope), eq(prices.scopeId, s.scopeId))
          : and(eq(prices.scope, s.scope), isNull(prices.scopeId)),
      );

      const rows = await db
        .select()
        .from(prices)
        .where(
          and(
            eq(prices.tenantId, tenantId),
            eq(prices.productType, productType),
            eq(prices.productId, productId),
            eq(prices.status, "active"),
            isNull(prices.deletedAt),
            lte(prices.effectiveFrom, orderDate),
            or(isNull(prices.effectiveTo), gte(prices.effectiveTo, orderDate)),
            or(...scopeFilters),
          ),
        );

      const winner = selectResolvedPriceCandidate(rows.map(mapPrice), normalizedScopeChain, quantity);

      if (!winner) {
        // Phase 2 fallback: read from legacy pricing columns
        return resolveLegacyPrice(db, tenantId, productType, productId, normalizedScopeChain);
      }

      return {
        price: winner,
        resolutionSource: "unified",
        matchedScope: winner.scope,
        searchedScopes: normalizedScopeChain.map((s) => s.scope),
        searchedChain: normalizedScopeChain.map((s) => ({ scope: s.scope, scopeId: s.scopeId })),
      };
    },

    async create(id, tenantId, data, createdBy) {
      const db = requireDatabase(clients);
      const [row] = await db
        .insert(prices)
        .values({
          id,
          tenantId,
          productType: data.productType,
          productId: data.productId,
          scope: data.scope,
          scopeId: data.scopeId ?? null,
          pricePerUnit: data.pricePerUnit != null ? String(data.pricePerUnit) : null,
          calcRate: data.calcRate != null ? String(data.calcRate) : null,
          calcMethod: data.calcMethod ?? null,
          calcThreshold: data.calcThreshold != null ? String(data.calcThreshold) : null,
          waived: data.waived ?? false,
          minQuantity: data.minQuantity != null ? String(data.minQuantity) : null,
          effectiveFrom: data.effectiveFrom,
          effectiveTo: data.effectiveTo ?? null,
          status: data.status ?? "draft",
          notes: data.notes ?? null,
          createdBy: createdBy ?? null,
        })
        .returning();
      return mapPrice(row);
    },

    async bulkCreate(tenantId, items, createdBy) {
      const db = requireDatabase(clients);
      const values = items.map(({ id, data }) => ({
        id,
        tenantId,
        productType: data.productType,
        productId: data.productId,
        scope: data.scope,
        scopeId: data.scopeId ?? null,
        pricePerUnit: data.pricePerUnit != null ? String(data.pricePerUnit) : null,
        calcRate: data.calcRate != null ? String(data.calcRate) : null,
        calcMethod: data.calcMethod ?? null,
        calcThreshold: data.calcThreshold != null ? String(data.calcThreshold) : null,
        waived: data.waived ?? false,
        minQuantity: data.minQuantity != null ? String(data.minQuantity) : null,
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo ?? null,
        status: data.status ?? "draft",
        notes: data.notes ?? null,
        createdBy: createdBy ?? null,
      }));
      const rows = await db.insert(prices).values(values).returning();
      return rows.map(mapPrice);
    },

    async update(priceId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.pricePerUnit !== undefined)
        setData.pricePerUnit = data.pricePerUnit != null ? String(data.pricePerUnit) : null;
      if (data.calcRate !== undefined) setData.calcRate = data.calcRate != null ? String(data.calcRate) : null;
      if (data.calcMethod !== undefined) setData.calcMethod = data.calcMethod ?? null;
      if (data.calcThreshold !== undefined)
        setData.calcThreshold = data.calcThreshold != null ? String(data.calcThreshold) : null;
      if (data.waived !== undefined) setData.waived = data.waived;
      if (data.minQuantity !== undefined)
        setData.minQuantity = data.minQuantity != null ? String(data.minQuantity) : null;
      if (data.effectiveFrom !== undefined) setData.effectiveFrom = data.effectiveFrom;
      if (data.effectiveTo !== undefined) setData.effectiveTo = data.effectiveTo ?? null;
      if (data.status !== undefined) setData.status = data.status;
      if (data.notes !== undefined) setData.notes = data.notes ?? null;
      const [row] = await db
        .update(prices)
        .set(setData)
        .where(and(eq(prices.id, priceId), eq(prices.tenantId, tenantId), isNull(prices.deletedAt)))
        .returning();
      return row ? mapPrice(row) : null;
    },

    async softDelete(priceId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(prices)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(prices.id, priceId), eq(prices.tenantId, tenantId), isNull(prices.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
