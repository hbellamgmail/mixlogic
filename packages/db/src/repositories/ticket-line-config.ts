import { and, asc, eq, inArray, isNull, max, sql } from "drizzle-orm";

import type {
  TicketLine,
  TicketLineCreateInput,
  TicketLineUpdateInput,
} from "@dcop/types";

import { requireDatabase, type DatabaseClients, type DcopDatabase } from "../client";
import { ticketLines, tickets } from "../schema";
import { mapTicketLine } from "./mappers";

export async function insertTicketLineInTx(
  tx: DcopDatabase,
  args: {
    id: string;
    tenantId: string;
    ticketId: string;
    lineNo: number;
    input: TicketLineCreateInput;
  },
): Promise<TicketLine> {
  const [row] = await tx
    .insert(ticketLines)
    .values({
      id: args.id,
      tenantId: args.tenantId,
      ticketId: args.ticketId,
      lineNo: args.lineNo,
      lineType: args.input.lineType,
      orderLineId: args.input.orderLineId ?? null,
      projectLineId: args.input.projectLineId ?? null,
      productId: args.input.productId,
      productCodeSnapshot: args.input.productCodeSnapshot ?? null,
      productNameSnapshot: args.input.productNameSnapshot ?? null,
      plannedQty: args.input.plannedQty != null ? String(args.input.plannedQty) : null,
      shippedQty: args.input.shippedQty != null ? String(args.input.shippedQty) : null,
      dischargedQty: args.input.dischargedQty != null ? String(args.input.dischargedQty) : null,
      returnedQty: args.input.returnedQty != null ? String(args.input.returnedQty) : null,
      billableQty: args.input.billableQty != null ? String(args.input.billableQty) : null,
      dosage: args.input.dosage ?? null,
      dosageUom: args.input.dosageUom ?? null,
      unit: args.input.unit,
      unitPrice: args.input.unitPrice != null ? String(args.input.unitPrice) : null,
      amount: args.input.amount != null ? String(args.input.amount) : null,
      source: args.input.source ?? "order_line",
      waived: args.input.waived ?? false,
      notes: args.input.notes ?? null,
    })
    .returning();
  return mapTicketLine(row);
}

export interface TicketLineConfigRepository {
  listByTicket(ticketId: string, tenantId: string): Promise<TicketLine[]>;
  listByTicketIds(ticketIds: string[], tenantId: string): Promise<TicketLine[]>;
  create(id: string, ticketId: string, tenantId: string, data: TicketLineCreateInput): Promise<TicketLine>;
  update(lineId: string, tenantId: string, data: TicketLineUpdateInput): Promise<TicketLine | null>;
  updatePrimaryQuantities(
    ticketId: string,
    tenantId: string,
    data: Pick<TicketLineUpdateInput, "shippedQty" | "dischargedQty" | "returnedQty" | "billableQty">,
  ): Promise<void>;
  billableQtyByOrderLine(orderId: string, tenantId: string): Promise<Record<string, number>>;
}

export function createTicketLineConfigRepository(clients: DatabaseClients): TicketLineConfigRepository {
  return {
    async listByTicket(ticketId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(ticketLines)
        .where(and(
          eq(ticketLines.ticketId, ticketId),
          eq(ticketLines.tenantId, tenantId),
          isNull(ticketLines.deletedAt),
        ))
        .orderBy(asc(ticketLines.lineNo));
      return rows.map(mapTicketLine);
    },

    async listByTicketIds(ticketIds, tenantId) {
      if (ticketIds.length === 0) return [];
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(ticketLines)
        .where(and(
          inArray(ticketLines.ticketId, ticketIds),
          eq(ticketLines.tenantId, tenantId),
          isNull(ticketLines.deletedAt),
        ))
        .orderBy(asc(ticketLines.ticketId), asc(ticketLines.lineNo));
      return rows.map(mapTicketLine);
    },

    async create(id, ticketId, tenantId, data) {
      const db = requireDatabase(clients);
      return db.transaction(async (tx) => {
        const [row] = await tx
          .select({ maxNo: max(ticketLines.lineNo) })
          .from(ticketLines)
          .where(and(
            eq(ticketLines.ticketId, ticketId),
            eq(ticketLines.tenantId, tenantId),
            isNull(ticketLines.deletedAt),
          ));

        return insertTicketLineInTx(tx, {
          id,
          tenantId,
          ticketId,
          lineNo: (row?.maxNo ?? 0) + 1,
          input: data,
        });
      });
    },

    async update(lineId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.plannedQty !== undefined) setData.plannedQty = data.plannedQty != null ? String(data.plannedQty) : null;
      if (data.shippedQty !== undefined) setData.shippedQty = data.shippedQty != null ? String(data.shippedQty) : null;
      if (data.dischargedQty !== undefined) setData.dischargedQty = data.dischargedQty != null ? String(data.dischargedQty) : null;
      if (data.returnedQty !== undefined) setData.returnedQty = data.returnedQty != null ? String(data.returnedQty) : null;
      if (data.billableQty !== undefined) setData.billableQty = data.billableQty != null ? String(data.billableQty) : null;
      if (data.dosage !== undefined) setData.dosage = data.dosage ?? null;
      if (data.dosageUom !== undefined) setData.dosageUom = data.dosageUom ?? null;
      if (data.unitPrice !== undefined) setData.unitPrice = data.unitPrice != null ? String(data.unitPrice) : null;
      if (data.amount !== undefined) setData.amount = data.amount != null ? String(data.amount) : null;
      if (data.waived !== undefined) setData.waived = data.waived;
      if (data.notes !== undefined) setData.notes = data.notes ?? null;

      const [row] = await db
        .update(ticketLines)
        .set(setData)
        .where(and(
          eq(ticketLines.id, lineId),
          eq(ticketLines.tenantId, tenantId),
          isNull(ticketLines.deletedAt),
        ))
        .returning();
      return row ? mapTicketLine(row) : null;
    },

    async updatePrimaryQuantities(ticketId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.shippedQty !== undefined) setData.shippedQty = data.shippedQty != null ? String(data.shippedQty) : null;
      if (data.dischargedQty !== undefined) setData.dischargedQty = data.dischargedQty != null ? String(data.dischargedQty) : null;
      if (data.returnedQty !== undefined) setData.returnedQty = data.returnedQty != null ? String(data.returnedQty) : null;
      if (data.billableQty !== undefined) setData.billableQty = data.billableQty != null ? String(data.billableQty) : null;

      await db
        .update(ticketLines)
        .set(setData)
        .where(and(
          eq(ticketLines.ticketId, ticketId),
          eq(ticketLines.tenantId, tenantId),
          eq(ticketLines.lineType, "primary"),
          isNull(ticketLines.deletedAt),
        ));
    },

    async billableQtyByOrderLine(orderId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select({
          orderLineId: ticketLines.orderLineId,
          total: sql<string>`COALESCE(SUM(${ticketLines.billableQty}), 0)`,
        })
        .from(ticketLines)
        .innerJoin(tickets, eq(tickets.id, ticketLines.ticketId))
        .where(and(
          eq(tickets.orderId, orderId),
          eq(tickets.tenantId, tenantId),
          eq(ticketLines.tenantId, tenantId),
          isNull(tickets.deletedAt),
          isNull(ticketLines.deletedAt),
          sql`${tickets.voidedAt} IS NULL`,
          sql`${ticketLines.orderLineId} IS NOT NULL`,
          sql`${ticketLines.billableQty} IS NOT NULL`,
        ))
        .groupBy(ticketLines.orderLineId);

      const result: Record<string, number> = {};
      for (const row of rows) {
        if (row.orderLineId) result[row.orderLineId] = Number(row.total);
      }
      return result;
    },
  };
}
