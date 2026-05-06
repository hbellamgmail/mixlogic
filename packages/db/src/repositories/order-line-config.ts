import { and, asc, eq, inArray, isNull, max, sql } from "drizzle-orm";

import type {
  OrderLine,
  OrderLineCreateInput,
  OrderLineStatus,
  OrderLineType,
  OrderLineUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients, type DcopDatabase } from "../client";
import { orderLines } from "../schema";

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

export function mapOrderLine(row: typeof orderLines.$inferSelect): OrderLine {
  return {
    id: row.id,
    tenantId: row.tenantId,
    orderId: row.orderId,
    lineNo: row.lineNo,
    lineType: row.lineType as OrderLineType,
    productId: row.productId,
    projectLineId: row.projectLineId,
    orderQty: row.orderQty != null ? Number(row.orderQty) : null,
    unit: row.unit,
    unitPrice: Number(row.unitPrice),
    deliveredQty: Number(row.deliveredQty),
    status: row.status as OrderLineStatus,
    parentOrderLineId: row.parentOrderLineId ?? null,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    createdBy: row.createdBy,
  };
}

/* ------------------------------------------------------------------ */
/*  Transactional helpers (used by order-config.create)                */
/* ------------------------------------------------------------------ */

/** Insert one order_lines row. Caller assigns id, lineNo, projectLineId, unitPrice. */
export async function insertOrderLineInTx(
  tx: DcopDatabase,
  args: {
    id: string;
    tenantId: string;
    orderId: string;
    lineNo: number;
    projectLineId: string;
    unitPrice: number;
    input: OrderLineCreateInput;
    parentOrderLineId: string | null;
    createdBy: string | null;
  },
): Promise<OrderLine> {
  const [row] = await tx
    .insert(orderLines)
    .values({
      id: args.id,
      tenantId: args.tenantId,
      orderId: args.orderId,
      lineNo: args.lineNo,
      lineType: args.input.lineType,
      productId: args.input.productId,
      projectLineId: args.projectLineId,
      orderQty: args.input.orderQty != null ? String(args.input.orderQty) : null,
      unit: args.input.unit,
      unitPrice: String(args.unitPrice),
      deliveredQty: "0",
      status: "active",
      parentOrderLineId: args.parentOrderLineId,
      notes: args.input.notes ?? null,
      createdBy: args.createdBy,
    })
    .returning();
  return mapOrderLine(row);
}

/** Compute the next line_no for an order (1-based). */
export async function nextOrderLineNoInTx(
  tx: DcopDatabase,
  orderId: string,
): Promise<number> {
  const [row] = await tx
    .select({ maxNo: max(orderLines.lineNo) })
    .from(orderLines)
    .where(eq(orderLines.orderId, orderId));
  return (row?.maxNo ?? 0) + 1;
}

/* ------------------------------------------------------------------ */
/*  Repository interface                                               */
/* ------------------------------------------------------------------ */

export interface OrderLineAddArgs {
  tenantId: string;
  orderId: string;
  projectLineId: string;
  /** Snapshotted from the parent project_line at write time. */
  unitPrice: number;
  parentOrderLineId?: string | null;
  createdBy: string | null;
}

export interface OrderLineConfigRepository {
  getById(lineId: string, tenantId: string): Promise<OrderLine | null>;
  listByOrder(orderId: string, tenantId: string): Promise<OrderLine[]>;
  listByOrderIds(orderIds: string[], tenantId: string): Promise<OrderLine[]>;
  /**
   * Append a new line to an existing order. Caller must already have
   * resolved/created the parent project_line and snapshotted unit_price.
   */
  add(id: string, args: OrderLineAddArgs, input: OrderLineCreateInput): Promise<OrderLine>;
  /**
   * Mutate qty/unit/status/notes only. Throws if the change would push
   * `delivered_qty` below the new `order_qty`. unit_price is frozen.
   */
  update(lineId: string, tenantId: string, changes: OrderLineUpdateInput): Promise<OrderLine | null>;
  /** Soft-cancel via status='cancelled'. */
  cancel(lineId: string, tenantId: string): Promise<OrderLine | null>;
  /** For the future ticket-line auto-slicer: bump delivered_qty as tickets complete. */
  bumpDeliveredQty(lineId: string, tenantId: string, delta: number): Promise<void>;
  /** Replace delivered_qty for every order line on an order from ticket-line rollups. */
  setDeliveredQtysForOrder(orderId: string, tenantId: string, deliveredByLineId: Record<string, number>): Promise<void>;
}

/* ------------------------------------------------------------------ */
/*  Factory                                                            */
/* ------------------------------------------------------------------ */

export function createOrderLineConfigRepository(clients: DatabaseClients): OrderLineConfigRepository {
  return {
    async getById(lineId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(orderLines)
        .where(and(
          eq(orderLines.id, lineId),
          eq(orderLines.tenantId, tenantId),
          isNull(orderLines.deletedAt),
        ))
        .limit(1);
      return row ? mapOrderLine(row) : null;
    },

    async listByOrder(orderId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orderLines)
        .where(and(
          eq(orderLines.orderId, orderId),
          eq(orderLines.tenantId, tenantId),
          isNull(orderLines.deletedAt),
        ))
        .orderBy(asc(orderLines.lineNo));
      return rows.map(mapOrderLine);
    },

    async listByOrderIds(orderIds, tenantId) {
      if (orderIds.length === 0) return [];
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orderLines)
        .where(and(
          inArray(orderLines.orderId, orderIds),
          eq(orderLines.tenantId, tenantId),
          isNull(orderLines.deletedAt),
        ))
        .orderBy(asc(orderLines.orderId), asc(orderLines.lineNo));
      return rows.map(mapOrderLine);
    },

    async add(id, args, input) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const lineNo = await nextOrderLineNoInTx(tx, args.orderId);
        return insertOrderLineInTx(tx, {
          id,
          tenantId: args.tenantId,
          orderId: args.orderId,
          lineNo,
          projectLineId: args.projectLineId,
          unitPrice: args.unitPrice,
          input,
          parentOrderLineId: args.parentOrderLineId ?? null,
          createdBy: args.createdBy,
        });
      });
    },

    async update(lineId, tenantId, changes) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(orderLines)
          .where(and(
            eq(orderLines.id, lineId),
            eq(orderLines.tenantId, tenantId),
            isNull(orderLines.deletedAt),
          ))
          .limit(1);
        if (!current) return null;

        // Floor invariant: order_qty >= delivered_qty
        if (changes.orderQty != null && changes.orderQty < Number(current.deliveredQty)) {
          throw new Error(
            `order_qty (${changes.orderQty}) cannot be less than delivered_qty (${current.deliveredQty}).`,
          );
        }

        const setData: Record<string, unknown> = { updatedAt: new Date() };
        if (changes.orderQty !== undefined) {
          setData.orderQty = changes.orderQty != null ? String(changes.orderQty) : null;
        }
        if (changes.unit !== undefined) setData.unit = changes.unit;
        if (changes.status !== undefined) setData.status = changes.status;
        if (changes.notes !== undefined) setData.notes = changes.notes ?? null;

        const [row] = await tx
          .update(orderLines)
          .set(setData)
          .where(and(
            eq(orderLines.id, lineId),
            eq(orderLines.tenantId, tenantId),
            isNull(orderLines.deletedAt),
          ))
          .returning();

        return row ? mapOrderLine(row) : null;
      });
    },

    async cancel(lineId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(orderLines)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(and(
          eq(orderLines.id, lineId),
          eq(orderLines.tenantId, tenantId),
          isNull(orderLines.deletedAt),
        ))
        .returning();
      return row ? mapOrderLine(row) : null;
    },

    async bumpDeliveredQty(lineId, tenantId, delta) {
      const db = requireDatabase(clients);
      await db
        .update(orderLines)
        .set({
          deliveredQty: sql`${orderLines.deliveredQty} + ${String(delta)}`,
          updatedAt: new Date(),
        })
        .where(and(
          eq(orderLines.id, lineId),
          eq(orderLines.tenantId, tenantId),
          isNull(orderLines.deletedAt),
        ));
    },

    async setDeliveredQtysForOrder(orderId, tenantId, deliveredByLineId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select({ id: orderLines.id })
        .from(orderLines)
        .where(and(
          eq(orderLines.orderId, orderId),
          eq(orderLines.tenantId, tenantId),
          isNull(orderLines.deletedAt),
        ));

      await db.transaction(async (tx) => {
        for (const row of rows) {
          const deliveredQty = deliveredByLineId[row.id] ?? 0;
          await tx
            .update(orderLines)
            .set({
              deliveredQty: String(deliveredQty),
              updatedAt: new Date(),
            })
            .where(and(
              eq(orderLines.id, row.id),
              eq(orderLines.tenantId, tenantId),
              isNull(orderLines.deletedAt),
            ));
        }
      });
    },
  };
}
