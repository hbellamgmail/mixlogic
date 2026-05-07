import { and, asc, eq, isNull, max, sql } from "drizzle-orm";

import type {
  PriceSourceScope,
  ProjectLine,
  ProjectLineCreateInput,
  ProjectLineStatus,
  ProjectLineType,
  ProjectLineUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients, type DcopDatabase } from "../client";
import { extras, prices, projectLines } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

export function mapProjectLine(row: typeof projectLines.$inferSelect): ProjectLine {
  return {
    id: row.id,
    tenantId: row.tenantId,
    projectId: row.projectId,
    lineNo: row.lineNo,
    lineType: row.lineType as ProjectLineType,
    productId: row.productId,
    committedQty: row.committedQty != null ? Number(row.committedQty) : null,
    committedUnit: row.committedUnit,
    committedUnitPrice: Number(row.committedUnitPrice),
    deliveredQty: Number(row.deliveredQty),
    status: row.status as ProjectLineStatus,
    sourcePriceScope: (row.sourcePriceScope as PriceSourceScope | null) ?? null,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    createdBy: row.createdBy,
  };
}

/* ------------------------------------------------------------------ */
/*  Transactional helpers (used by project-config.create)              */
/* ------------------------------------------------------------------ */

/**
 * Insert a project_lines row. Caller assigns id and lineNo.
 * Returns the inserted row mapped to ProjectLine.
 */
export async function insertProjectLineInTx(
  tx: DcopDatabase,
  args: {
    id: string;
    tenantId: string;
    projectId: string;
    lineNo: number;
    input: ProjectLineCreateInput;
    createdBy: string | null;
  },
): Promise<ProjectLine> {
  const [row] = await tx
    .insert(projectLines)
    .values({
      id: args.id,
      tenantId: args.tenantId,
      projectId: args.projectId,
      lineNo: args.lineNo,
      lineType: args.input.lineType,
      productId: args.input.productId,
      committedQty: args.input.committedQty != null ? String(args.input.committedQty) : null,
      committedUnit: args.input.committedUnit,
      committedUnitPrice: String(args.input.committedUnitPrice),
      deliveredQty: "0",
      status: "active",
      sourcePriceScope: args.input.sourcePriceScope ?? null,
      notes: args.input.notes ?? null,
      createdBy: args.createdBy,
    })
    .returning();
  return mapProjectLine(row);
}

/**
 * Upsert the matching prices.scope='project' row for a line.
 * - If an active project-scope price exists for the (tenant, productType, productId, project),
 *   updates its price_per_unit.
 * - Else inserts a fresh row.
 *
 * `effectiveFrom` defaults to project.start_date if provided, otherwise today (UTC date).
 */
export async function syncLineToPricesInTx(
  tx: DcopDatabase,
  args: {
    priceId: string;
    tenantId: string;
    projectId: string;
    lineType: ProjectLineType;
    productId: string;
    pricePerUnit: number;
    effectiveFrom: Date;
  },
): Promise<void> {
  const priceFields = args.lineType === "extra"
    ? await (async () => {
        const [extra] = await tx
          .select({
            calcMethod: extras.calcMethod,
            calcThreshold: extras.calcThreshold,
          })
          .from(extras)
          .where(and(
            eq(extras.id, args.productId),
            eq(extras.tenantId, args.tenantId),
            isNull(extras.deletedAt),
          ))
          .limit(1);
        if (!extra) throw new Error(`Extra ${args.productId} not found.`);
        return {
          pricePerUnit: null,
          calcRate: String(args.pricePerUnit),
          calcMethod: extra.calcMethod,
          calcThreshold: extra.calcThreshold,
        };
      })()
    : {
        pricePerUnit: String(args.pricePerUnit),
        calcRate: null,
        calcMethod: null,
        calcThreshold: null,
      };

  const existing = await tx
    .select({ id: prices.id })
    .from(prices)
    .where(and(
      eq(prices.tenantId, args.tenantId),
      eq(prices.productType, args.lineType),
      eq(prices.productId, args.productId),
      eq(prices.scope, "project"),
      eq(prices.scopeId, args.projectId),
      eq(prices.status, "active"),
      isNull(prices.deletedAt),
    ))
    .limit(1);

  if (existing.length > 0) {
    await tx
      .update(prices)
      .set({
        ...priceFields,
        updatedAt: new Date(),
      })
      .where(eq(prices.id, existing[0].id));
    return;
  }

  await tx
    .insert(prices)
    .values({
      id: args.priceId,
      tenantId: args.tenantId,
      productType: args.lineType,
      productId: args.productId,
      scope: "project",
      scopeId: args.projectId,
      ...priceFields,
      effectiveFrom: args.effectiveFrom,
      status: "active",
    });
}

/**
 * Retire the active project-scope prices row matching this line.
 * Sets effective_to = today; doesn't soft-delete (keeps historical lookups working).
 */
export async function retireLinePriceInTx(
  tx: DcopDatabase,
  args: {
    tenantId: string;
    projectId: string;
    lineType: ProjectLineType;
    productId: string;
  },
): Promise<void> {
  const today = new Date();
  await tx
    .update(prices)
    .set({
      effectiveTo: today,
      updatedAt: today,
    })
    .where(and(
      eq(prices.tenantId, args.tenantId),
      eq(prices.productType, args.lineType),
      eq(prices.productId, args.productId),
      eq(prices.scope, "project"),
      eq(prices.scopeId, args.projectId),
      eq(prices.status, "active"),
      isNull(prices.deletedAt),
    ));
}

/** Compute the next line_no for a project (1-based). */
export async function nextLineNoInTx(
  tx: DcopDatabase,
  projectId: string,
): Promise<number> {
  const [row] = await tx
    .select({ maxNo: max(projectLines.lineNo) })
    .from(projectLines)
    .where(eq(projectLines.projectId, projectId));
  return (row?.maxNo ?? 0) + 1;
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface ProjectLineConfigRepository {
  getById(lineId: string, tenantId: string): Promise<ProjectLine | null>;
  listByProject(projectId: string, tenantId: string): Promise<ProjectLine[]>;
  /** Find the active project_line matching (project, lineType, productId); null if none. */
  findActiveByProduct(
    projectId: string,
    tenantId: string,
    lineType: ProjectLineType,
    productId: string,
  ): Promise<ProjectLine | null>;
  /** Append a new line to an existing project. Atomically writes line + prices row. */
  add(
    id: string,
    priceId: string,
    args: { tenantId: string; projectId: string; effectiveFrom: Date; createdBy: string | null },
    input: ProjectLineCreateInput,
  ): Promise<ProjectLine>;
  /** Update fields. Caller is responsible for writing the audit_log entry. */
  update(lineId: string, tenantId: string, changes: ProjectLineUpdateInput): Promise<ProjectLine | null>;
  /** Cancel and retire the matching prices row. Caller writes audit_log. */
  cancel(lineId: string, tenantId: string): Promise<ProjectLine | null>;
  /** For Phase 3: bump delivered_qty as tickets complete. */
  bumpDeliveredQty(lineId: string, tenantId: string, delta: number): Promise<void>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createProjectLineConfigRepository(clients: DatabaseClients): ProjectLineConfigRepository {
  return {
    async getById(lineId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(projectLines)
        .where(and(
          eq(projectLines.id, lineId),
          eq(projectLines.tenantId, tenantId),
          isNull(projectLines.deletedAt),
        ))
        .limit(1);
      return row ? mapProjectLine(row) : null;
    },

    async listByProject(projectId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(projectLines)
        .where(and(
          eq(projectLines.projectId, projectId),
          eq(projectLines.tenantId, tenantId),
          isNull(projectLines.deletedAt),
        ))
        .orderBy(asc(projectLines.lineNo));
      return rows.map(mapProjectLine);
    },

    async findActiveByProduct(projectId, tenantId, lineType, productId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(projectLines)
        .where(and(
          eq(projectLines.projectId, projectId),
          eq(projectLines.tenantId, tenantId),
          eq(projectLines.lineType, lineType),
          eq(projectLines.productId, productId),
          eq(projectLines.status, "active"),
          isNull(projectLines.deletedAt),
        ))
        .limit(1);
      return row ? mapProjectLine(row) : null;
    },

    async add(id, priceId, args, input) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const lineNo = await nextLineNoInTx(tx, args.projectId);
        const line = await insertProjectLineInTx(tx, {
          id,
          tenantId: args.tenantId,
          projectId: args.projectId,
          lineNo,
          input,
          createdBy: args.createdBy,
        });
        await syncLineToPricesInTx(tx, {
          priceId,
          tenantId: args.tenantId,
          projectId: args.projectId,
          lineType: input.lineType,
          productId: input.productId,
          pricePerUnit: input.committedUnitPrice,
          effectiveFrom: args.effectiveFrom,
        });
        return line;
      });
    },

    async update(lineId, tenantId, changes) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(projectLines)
          .where(and(
            eq(projectLines.id, lineId),
            eq(projectLines.tenantId, tenantId),
            isNull(projectLines.deletedAt),
          ))
          .limit(1);
        if (!current) return null;

        // Floor invariant: committed_qty >= delivered_qty
        if (changes.committedQty != null && changes.committedQty < Number(current.deliveredQty)) {
          throw new Error(
            `committed_qty (${changes.committedQty}) cannot be less than delivered_qty (${current.deliveredQty}).`,
          );
        }

        const setData: Record<string, unknown> = { updatedAt: new Date() };
        if (changes.committedQty !== undefined) {
          setData.committedQty = changes.committedQty != null ? String(changes.committedQty) : null;
        }
        if (changes.committedUnit !== undefined) setData.committedUnit = changes.committedUnit;
        if (changes.committedUnitPrice !== undefined) {
          setData.committedUnitPrice = String(changes.committedUnitPrice);
          // Override marker — sales explicitly edited the price
          setData.sourcePriceScope = "override";
        }
        if (changes.status !== undefined) setData.status = changes.status;
        if (changes.notes !== undefined) setData.notes = changes.notes ?? null;

        const [row] = await tx
          .update(projectLines)
          .set(setData)
          .where(and(
            eq(projectLines.id, lineId),
            eq(projectLines.tenantId, tenantId),
            isNull(projectLines.deletedAt),
          ))
          .returning();

        if (!row) return null;
        const line = mapProjectLine(row);

        // If the unit price changed, sync the matching prices row
        if (changes.committedUnitPrice !== undefined) {
          await syncLineToPricesInTx(tx, {
            priceId: `prc_${line.id}`,
            tenantId,
            projectId: line.projectId,
            lineType: line.lineType,
            productId: line.productId,
            pricePerUnit: line.committedUnitPrice,
            effectiveFrom: new Date(),
          });
        }

        // If the line was cancelled via update, retire the prices row
        if (changes.status === "cancelled") {
          await retireLinePriceInTx(tx, {
            tenantId,
            projectId: line.projectId,
            lineType: line.lineType,
            productId: line.productId,
          });
        }

        return line;
      });
    },

    async cancel(lineId, tenantId) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(projectLines)
          .where(and(
            eq(projectLines.id, lineId),
            eq(projectLines.tenantId, tenantId),
            isNull(projectLines.deletedAt),
          ))
          .limit(1);
        if (!current) return null;

        const now = new Date();
        const [row] = await tx
          .update(projectLines)
          .set({ status: "cancelled", updatedAt: now })
          .where(and(
            eq(projectLines.id, lineId),
            eq(projectLines.tenantId, tenantId),
            isNull(projectLines.deletedAt),
          ))
          .returning();
        if (!row) return null;
        const line = mapProjectLine(row);

        await retireLinePriceInTx(tx, {
          tenantId,
          projectId: line.projectId,
          lineType: line.lineType,
          productId: line.productId,
        });

        return line;
      });
    },

    async bumpDeliveredQty(lineId, tenantId, delta) {
      const db = requireDatabase(clients);
      await db
        .update(projectLines)
        .set({
          deliveredQty: sql`${projectLines.deliveredQty} + ${String(delta)}`,
          updatedAt: new Date(),
        })
        .where(and(
          eq(projectLines.id, lineId),
          eq(projectLines.tenantId, tenantId),
          isNull(projectLines.deletedAt),
        ));
    },
  };
}
