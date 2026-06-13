import assert from "node:assert/strict";
import test from "node:test";
import { and, eq } from "drizzle-orm";

import { closeDatabaseClients, createDatabaseClients, type DatabaseClients } from "../client";
import { orderLines, orders, ticketLines, tickets } from "../schema";
import { createOrderLineConfigRepository } from "./order-line-config";
import { createTicketLineConfigRepository } from "./ticket-line-config";

/**
 * Reconciliation tripwire for the delivered-quantity rollup.
 *
 * Invariant: order_line.delivered_qty MUST equal the exact sum of
 * ticket_line.billable_qty across that order line's non-voided tickets.
 * `ticket_lines` is the single source of truth; everything above is derived
 * via recompute (see recalcDelivered in apps/api). These tests exercise the
 * real SQL rollup primitives against Postgres so the invariant can never
 * silently drift again.
 *
 * Requires a live database (pnpm db:up && pnpm db:migrate). Run via pnpm test:db.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://dcop:dcop@127.0.0.1:5432/dcop";

function makeTenantId() {
  return `test_rollup_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function cleanupTenant(tenantId: string) {
  const clients = createDatabaseClients({ DATABASE_URL });
  const db = clients.database.db;
  if (!db) throw new Error("DATABASE_URL required for rollup reconciliation tests.");
  try {
    await db.delete(ticketLines).where(eq(ticketLines.tenantId, tenantId));
    await db.delete(tickets).where(eq(tickets.tenantId, tenantId));
    await db.delete(orderLines).where(eq(orderLines.tenantId, tenantId));
    await db.delete(orders).where(eq(orders.tenantId, tenantId));
  } finally {
    await closeDatabaseClients(clients);
  }
}

function db(clients: DatabaseClients) {
  const handle = clients.database.db;
  if (!handle) throw new Error("DATABASE_URL required for rollup reconciliation tests.");
  return handle;
}

async function seedOrderWithLine(clients: DatabaseClients, tenantId: string) {
  const orderId = `ord_${tenantId}`;
  const orderLineId = `ol_${tenantId}`;
  const ts = new Date();
  await db(clients).insert(orders).values({
    id: orderId,
    tenantId,
    orderNumber: `ORD-${tenantId.slice(-6)}`,
    customerId: `cust_${tenantId}`,
    projectId: `proj_${tenantId}`,
    plantId: `plant_${tenantId}`,
    quantityOrdered: "50",
    deliveryDate: "2026-06-12",
    requestedTime: ts,
  });
  await db(clients).insert(orderLines).values({
    id: orderLineId,
    tenantId,
    orderId,
    lineNo: 1,
    lineType: "primary",
    productId: `mix_${tenantId}`,
    projectLineId: `pl_${tenantId}`,
    unit: "yd",
    unitPrice: "142.00",
  });
  return { orderId, orderLineId };
}

async function addDelivery(
  clients: DatabaseClients,
  tenantId: string,
  opts: { orderId: string; orderLineId: string; suffix: string; billableQty: number; voided?: boolean },
) {
  const ticketId = `tkt_${tenantId}_${opts.suffix}`;
  const ts = new Date();
  await db(clients).insert(tickets).values({
    id: ticketId,
    tenantId,
    ticketNumber: `T-${opts.suffix}`,
    orderId: opts.orderId,
    customerId: `cust_${tenantId}`,
    plantId: `plant_${tenantId}`,
    mixId: `mix_${tenantId}`,
    quantityYd: String(opts.billableQty),
    status: "completed",
    scheduledTime: ts,
    createdBy: "manual",
    dispatcherOverride: false,
    voidedAt: opts.voided ? ts : null,
  });
  await db(clients).insert(ticketLines).values({
    id: `tl_${tenantId}_${opts.suffix}`,
    tenantId,
    ticketId,
    lineNo: 1,
    lineType: "primary",
    productId: `mix_${tenantId}`,
    orderLineId: opts.orderLineId,
    unit: "yd",
    billableQty: String(opts.billableQty),
  });
}

test("rollup: order_line.delivered_qty equals the exact decimal sum of ticket_line.billable_qty", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const ticketLineRepo = createTicketLineConfigRepository(clients);
  const orderLineRepo = createOrderLineConfigRepository(clients);
  try {
    const { orderId, orderLineId } = await seedOrderWithLine(clients, tenantId);
    // 0.1 + 0.2 = 0.30000000000000004 in IEEE-754 float; numeric SUM gives 0.30.
    await addDelivery(clients, tenantId, { orderId, orderLineId, suffix: "a", billableQty: 0.1 });
    await addDelivery(clients, tenantId, { orderId, orderLineId, suffix: "b", billableQty: 0.2 });

    const byLine = await ticketLineRepo.billableQtyByOrderLine(orderId, tenantId);
    assert.equal(byLine[orderLineId], 0.3);

    await orderLineRepo.setDeliveredQtysForOrder(orderId, tenantId, byLine);
    const [row] = await db(clients)
      .select()
      .from(orderLines)
      .where(and(eq(orderLines.id, orderLineId), eq(orderLines.tenantId, tenantId)));

    // Stored exactly as decimal — not a drifting float — and reconciles to the line sum.
    assert.equal(row.deliveredQty, "0.30");
    assert.equal(Number(row.deliveredQty), 0.3);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});

test("rollup: voided tickets are excluded from the delivered rollup", async () => {
  const tenantId = makeTenantId();
  const clients = createDatabaseClients({ DATABASE_URL });
  const ticketLineRepo = createTicketLineConfigRepository(clients);
  try {
    const { orderId, orderLineId } = await seedOrderWithLine(clients, tenantId);
    await addDelivery(clients, tenantId, { orderId, orderLineId, suffix: "live", billableQty: 10 });
    await addDelivery(clients, tenantId, { orderId, orderLineId, suffix: "void", billableQty: 7, voided: true });

    const byLine = await ticketLineRepo.billableQtyByOrderLine(orderId, tenantId);
    // 17 would mean the voided ticket leaked into billing.
    assert.equal(byLine[orderLineId], 10);
  } finally {
    await closeDatabaseClients(clients);
    await cleanupTenant(tenantId);
  }
});
