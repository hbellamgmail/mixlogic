import { and, asc, desc, eq, gt, gte, isNull, lte } from "drizzle-orm";

import type { Order, OrderCreateInput, OrderLine, OrderLineCreateInput, OrderUpdateInput } from "@dcop/types";

import { requireDatabase, type DatabaseClients } from "../client";
import { orders } from "../schema";
import { mapOrder, type ListOptions } from "./mappers";
import { insertOrderLineInTx } from "./order-line-config";

/** Pre-resolved line input paired with its assigned id, project_line_id, and frozen unit_price. */
export type OrderLineEntry = {
  id: string;
  projectLineId: string;
  unitPrice: number;
  parentOrderLineId: string | null;
  input: OrderLineCreateInput;
};

export interface OrderConfigRepository {
  getById(orderId: string, tenantId: string): Promise<Order | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Order[]>;
  listByCustomer(customerId: string, tenantId: string): Promise<Order[]>;
  listByProject(projectId: string, tenantId: string): Promise<Order[]>;
  listByDate(tenantId: string, deliveryDate: string): Promise<Order[]>;
  listByDateRange(tenantId: string, startDate: string, endDate: string): Promise<Order[]>;
  listByStatus(tenantId: string, status: string): Promise<Order[]>;
  create(
    id: string,
    tenantId: string,
    orderNumber: string,
    data: OrderCreateInput,
    lineEntries: OrderLineEntry[],
    createdBy: string | null,
  ): Promise<{ order: Order; lines: OrderLine[] }>;
  update(orderId: string, tenantId: string, data: OrderUpdateInput): Promise<Order | null>;
  softDelete(orderId: string, tenantId: string): Promise<boolean>;
}

export function createOrderConfigRepository(clients: DatabaseClients): OrderConfigRepository {
  return {
    async getById(orderId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.tenantId, tenantId), isNull(orders.deletedAt)))
        .limit(1);
      return row ? mapOrder(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(orders.tenantId, tenantId), isNull(orders.deletedAt)];
      if (options?.cursor) conditions.push(gt(orders.id, options.cursor));
      let query = db
        .select()
        .from(orders)
        .where(and(...conditions))
        .orderBy(desc(orders.requestedTime));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapOrder);
    },

    async listByCustomer(customerId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orders)
        .where(and(eq(orders.customerId, customerId), eq(orders.tenantId, tenantId), isNull(orders.deletedAt)))
        .orderBy(desc(orders.requestedTime));
      return rows.map(mapOrder);
    },

    async listByProject(projectId, tenantId) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orders)
        .where(and(eq(orders.projectId, projectId), eq(orders.tenantId, tenantId), isNull(orders.deletedAt)))
        .orderBy(desc(orders.requestedTime));
      return rows.map(mapOrder);
    },

    async listByDate(tenantId, deliveryDate) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orders)
        .where(and(eq(orders.tenantId, tenantId), eq(orders.deliveryDate, deliveryDate), isNull(orders.deletedAt)))
        .orderBy(asc(orders.requestedTime));
      return rows.map(mapOrder);
    },

    async listByDateRange(tenantId, startDate, endDate) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orders)
        .where(and(
          eq(orders.tenantId, tenantId),
          gte(orders.deliveryDate, startDate),
          lte(orders.deliveryDate, endDate),
          isNull(orders.deletedAt),
        ))
        .orderBy(asc(orders.deliveryDate), asc(orders.requestedTime));
      return rows.map(mapOrder);
    },

    async listByStatus(tenantId, status) {
      const db = requireDatabase(clients);
      const rows = await db
        .select()
        .from(orders)
        .where(and(eq(orders.tenantId, tenantId), eq(orders.status, status), isNull(orders.deletedAt)))
        .orderBy(desc(orders.requestedTime));
      return rows.map(mapOrder);
    },

    async create(id, tenantId, orderNumber, data, lineEntries, createdBy) {
      const db = requireDatabase(clients);
      if (!data.projectId) {
        throw new Error("order.create requires a resolved projectId (router lazy-resolves Spot Sales).");
      }
      const projectId = data.projectId;
      return db.transaction(async (tx) => {
        const [row] = await tx
          .insert(orders)
          .values({
            id,
            tenantId,
            externalId: data.externalId ?? id,
            orderNumber,
            businessLine: data.businessLine ?? "ready_mix",
            orderType: data.orderType ?? "standard",
            status: data.status ?? "draft",
            customerId: data.customerId,
            projectId,
            plantId: data.plantId,
            quantityOrdered: String(data.quantityOrdered),
            quantityDelivered: String(data.quantityDelivered ?? 0),
            quantityUnit: data.quantityUnit ?? "yd",
            loadSize: data.loadSize ?? null,
            loadSpacingMin: data.loadSpacingMin ?? null,
            pourType: data.pourType ?? null,
            placementMethod: data.placementMethod ?? null,
            deliveryDate: data.deliveryDate,
            requestedTime: data.requestedTime,
            priority: data.priority ?? "normal",
            siteContactName: data.siteContactName ?? null,
            siteContactPhone: data.siteContactPhone ?? null,
            poNumber: data.poNumber ?? null,
            quoteId: data.quoteId ?? null,
            specialInstructions: data.specialInstructions ?? null,
            salesRepId: data.salesRepId ?? null,
            createdByUserId: data.createdByUserId ?? null,
            createdBy: data.createdBy ?? "manual",
            copilotReasoning: data.copilotReasoning ?? null,
            copilotConfidence: data.copilotConfidence ?? null,
            notes: data.notes ?? null,
            metadata: data.metadata ?? null,
          })
          .returning();

        const lines: OrderLine[] = [];
        for (let i = 0; i < lineEntries.length; i++) {
          const entry = lineEntries[i];
          const line = await insertOrderLineInTx(tx, {
            id: entry.id,
            tenantId,
            orderId: id,
            lineNo: i + 1,
            projectLineId: entry.projectLineId,
            unitPrice: entry.unitPrice,
            parentOrderLineId: entry.parentOrderLineId,
            input: entry.input,
            createdBy,
          });
          lines.push(line);
        }

        return { order: mapOrder(row), lines };
      });
    },

    async update(orderId, tenantId, data) {
      const db = requireDatabase(clients);
      const setData: Record<string, unknown> = { updatedAt: new Date() };
      if (data.externalId !== undefined) setData.externalId = data.externalId;
      if (data.businessLine !== undefined) setData.businessLine = data.businessLine;
      if (data.orderType !== undefined) setData.orderType = data.orderType;
      if (data.status !== undefined) setData.status = data.status;
      if (data.customerId !== undefined) setData.customerId = data.customerId;
      if (data.projectId !== undefined) setData.projectId = data.projectId;
      if (data.plantId !== undefined) setData.plantId = data.plantId;
      if (data.quantityOrdered !== undefined) setData.quantityOrdered = String(data.quantityOrdered);
      if (data.quantityDelivered !== undefined) setData.quantityDelivered = String(data.quantityDelivered);
      if (data.quantityUnit !== undefined) setData.quantityUnit = data.quantityUnit;
      if (data.loadSize !== undefined) setData.loadSize = data.loadSize ?? null;
      if (data.loadSpacingMin !== undefined) setData.loadSpacingMin = data.loadSpacingMin ?? null;
      if (data.pourType !== undefined) setData.pourType = data.pourType ?? null;
      if (data.placementMethod !== undefined) setData.placementMethod = data.placementMethod ?? null;
      if (data.deliveryDate !== undefined) setData.deliveryDate = data.deliveryDate;
      if (data.requestedTime !== undefined) setData.requestedTime = data.requestedTime;
      if (data.priority !== undefined) setData.priority = data.priority;
      if (data.siteContactName !== undefined) setData.siteContactName = data.siteContactName ?? null;
      if (data.siteContactPhone !== undefined) setData.siteContactPhone = data.siteContactPhone ?? null;
      if (data.poNumber !== undefined) setData.poNumber = data.poNumber ?? null;
      if (data.quoteId !== undefined) setData.quoteId = data.quoteId ?? null;
      if (data.specialInstructions !== undefined) setData.specialInstructions = data.specialInstructions ?? null;
      if (data.salesRepId !== undefined) setData.salesRepId = data.salesRepId ?? null;
      if (data.createdByUserId !== undefined) setData.createdByUserId = data.createdByUserId ?? null;
      if (data.createdBy !== undefined) setData.createdBy = data.createdBy;
      if (data.copilotReasoning !== undefined) setData.copilotReasoning = data.copilotReasoning ?? null;
      if (data.copilotConfidence !== undefined) setData.copilotConfidence = data.copilotConfidence ?? null;
      if (data.notes !== undefined) setData.notes = data.notes ?? null;
      if (data.metadata !== undefined) setData.metadata = data.metadata ?? null;
      if (data.cancelledAt !== undefined) setData.cancelledAt = data.cancelledAt ?? null;
      if (data.cancelReason !== undefined) setData.cancelReason = data.cancelReason ?? null;
      if (data.holdReason !== undefined) setData.holdReason = data.holdReason ?? null;
      if (data.releasedAt !== undefined) setData.releasedAt = data.releasedAt ?? null;
      if (data.heldAt !== undefined) setData.heldAt = data.heldAt ?? null;
      const [row] = await db
        .update(orders)
        .set(setData)
        .where(and(eq(orders.id, orderId), eq(orders.tenantId, tenantId), isNull(orders.deletedAt)))
        .returning();
      return row ? mapOrder(row) : null;
    },

    async softDelete(orderId, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db
        .update(orders)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(orders.id, orderId), eq(orders.tenantId, tenantId), isNull(orders.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
