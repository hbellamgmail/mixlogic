import {
  orderCreateSchema,
  orderLineCreateSchema,
  orderLineUpdateSchema,
  orderUpdateSchema,
  type OrderLineCreateInput,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import type { Context } from "../context";
import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
import { resolveOrCreateProjectLine } from "../lib/order-line-resolver";

const SPOT_SALES_CODE_PREFIX = "SPOT-SALES";
const orderUpdateInputSchema = z.object({ orderId: z.string() }).merge(orderUpdateSchema).strict();

/**
 * Resolve (or lazy-create) the per-(tenant, customer) Spot Sales project.
 * Used when an order is created without an explicit projectId (walk-up flow).
 */
async function resolveSpotSalesProjectId(ctx: Context, customerId: string): Promise<string> {
  const existing = await ctx.repositories.project.findDefaultSpotSales(ctx.tenantId, customerId);
  if (existing) return existing.id;
  const id = generateId("project");
  // Code must be unique per tenant; suffix by customerId to avoid collisions
  // when multiple customers each get their own Spot Sales bucket.
  const code = `${SPOT_SALES_CODE_PREFIX}-${customerId.slice(-8)}`;
  const project = await ctx.repositories.project.createSpotSales(id, {
    tenantId: ctx.tenantId,
    customerId,
    code,
    name: "Spot Sales",
  });
  return project.id;
}

/** Validate a line's productId points at the right catalog table. */
async function validateLineProduct(ctx: Context, line: OrderLineCreateInput): Promise<void> {
  if (line.lineType === "primary") {
    const mix = await ctx.repositories.mix.getById(line.productId, ctx.tenantId);
    if (!mix) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${line.productId} not found.` });
    }
  } else if (line.lineType === "extra") {
    const extra = await ctx.repositories.extra.getById(line.productId, ctx.tenantId);
    if (!extra) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Extra ${line.productId} not found.` });
    }
  } else {
    const additive = await ctx.repositories.additive.getById(line.productId, ctx.tenantId);
    if (!additive) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Additive ${line.productId} not found.` });
    }
  }
}

export const orderRouter = router({
  list: permissionProcedure("orders", "read").query(({ ctx }) =>
    ctx.repositories.order.listByTenant(ctx.tenantId)),

  listPaginated: permissionProcedure("orders", "read")
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.order.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  listByCustomer: permissionProcedure("orders", "read")
    .input(z.object({ customerId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.order.listByCustomer(input.customerId, ctx.tenantId)),

  listByProject: permissionProcedure("orders", "read")
    .input(z.object({ projectId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.order.listByProject(input.projectId, ctx.tenantId)),

  listByDate: permissionProcedure("orders", "read")
    .input(z.object({ deliveryDate: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.order.listByDate(ctx.tenantId, input.deliveryDate)),

  listByDateRange: permissionProcedure("orders", "read")
    .input(z.object({ startDate: z.string(), endDate: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.order.listByDateRange(ctx.tenantId, input.startDate, input.endDate)),

  listByDateRangeWithCounts: permissionProcedure("orders", "read")
    .input(z.object({ startDate: z.string(), endDate: z.string() }))
    .query(async ({ ctx, input }) => {
      const orders = await ctx.repositories.order.listByDateRange(
        ctx.tenantId, input.startDate, input.endDate,
      );
      const orderIds = orders.map((o) => o.id);
      const ticketCounts = orderIds.length > 0
        ? await ctx.repositories.ticket.ticketCountsByOrderIds(ctx.tenantId, orderIds)
        : {};
      return { orders, ticketCounts };
    }),

  listByStatus: permissionProcedure("orders", "read")
    .input(z.object({ status: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.order.listByStatus(ctx.tenantId, input.status)),

  getById: permissionProcedure("orders", "read")
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      return order;
    }),

  /** List the active order_lines for an order. */
  listLines: permissionProcedure("orders", "read")
    .input(z.object({ orderId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.orderLine.listByOrder(input.orderId, ctx.tenantId)),

  /** Batch order_lines for list views. */
  listLinesByOrderIds: permissionProcedure("orders", "read")
    .input(z.object({ orderIds: z.array(z.string()) }))
    .query(({ ctx, input }) =>
      ctx.repositories.orderLine.listByOrderIds(input.orderIds, ctx.tenantId)),

  create: permissionProcedure("orders", "write")
    .input(orderCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // 1. Validate customer + plant FKs.
      const customer = await ctx.repositories.customer.getById(input.customerId, ctx.tenantId);
      if (!customer) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${input.customerId} not found.` });
      }
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.plantId} not found.` });
      }

      // 2. Resolve projectId (lazy-create Spot Sales when omitted).
      let projectId = input.projectId;
      if (!projectId) {
        projectId = await resolveSpotSalesProjectId(ctx, input.customerId);
      } else {
        const project = await ctx.repositories.project.getById(projectId, ctx.tenantId);
        if (!project) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Project ${projectId} not found.` });
        }
      }

      // 3. Validate line products and require ≥1 primary line.
      const primaryCount = input.lines.filter((l) => l.lineType === "primary").length;
      if (primaryCount < 1) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "An order needs at least one primary mix line." });
      }
      for (const line of input.lines) {
        await validateLineProduct(ctx, line);
      }

      // 3b. Validate parent-child rules:
      //   - additive lines must reference a parent primary line
      //   - extra lines may optionally reference a parent primary line
      //   - parentLineRef must point at a primary line that exists in the same input
      for (let i = 0; i < input.lines.length; i++) {
        const line = input.lines[i];
        const ref = line.parentLineRef;
        if (line.lineType === "primary") {
          if (ref != null) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Primary line ${i + 1} cannot have a parent.` });
          }
          continue;
        }
        if (line.lineType === "additive") {
          if (ref == null) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Additive line ${i + 1} must attach to a primary mix line.`,
            });
          }
        }
        if (ref != null) {
          if (ref < 0 || ref >= input.lines.length || ref === i) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Line ${i + 1} has an invalid parent reference.`,
            });
          }
          if (input.lines[ref].lineType !== "primary") {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Line ${i + 1} can only attach to a primary mix line.`,
            });
          }
        }
      }

      // 4. Resolve / create project_lines and snapshot unit_price per order_line.
      const deliveryDate = new Date(input.deliveryDate);
      const linesWithRefs: { id: string; projectLineId: string; unitPrice: number; parentOrderLineId: string | null; input: OrderLineCreateInput }[] = [];
      // parentLineRef on a child references the index of its parent in input.lines.
      // Pre-generate ids so forward parent references resolve deterministically.
      const inputOrderLineIds = input.lines.map(() => generateId("orl"));
      for (let i = 0; i < input.lines.length; i++) {
        const line = input.lines[i];
        const resolved = await resolveOrCreateProjectLine(ctx, {
          projectId,
          customerId: input.customerId,
          plantId: input.plantId,
          plantAreaId: plant.areaId ?? null,
          deliveryDate,
          line,
        });
        const parentOrderLineId = line.parentLineRef != null
          ? inputOrderLineIds[line.parentLineRef]!
          : null;
        linesWithRefs.push({
          id: inputOrderLineIds[i]!,
          projectLineId: resolved.projectLine.id,
          unitPrice: resolved.unitPrice,
          parentOrderLineId,
          input: line,
        });
      }

      // 5. Atomic write: order + lines.
      const id = generateId("ord");
      const seq = await ctx.repositories.sequence.nextVal(ctx.tenantId, "order");
      const orderNumber = String(seq);
      try {
        const created = await ctx.repositories.order.create(
          id,
          ctx.tenantId,
          orderNumber,
          { ...input, projectId },
          linesWithRefs,
          ctx.user?.id ?? null,
        );
        ctx.publish(["orders"]);
        return created;
      } catch (err) {
        handleUniqueConstraint(err, "An order with this order number or external ID already exists.");
      }
    }),

  /** Append a line to an existing order. */
  addLine: permissionProcedure("orders", "write")
    .input(z.object({
      orderId: z.string(),
      line: orderLineCreateSchema,
      parentOrderLineId: z.string().nullable().optional(),
      reason: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      const plant = await ctx.repositories.plant.getById(order!.plantId, ctx.tenantId);

      await validateLineProduct(ctx, input.line);
      if (input.line.parentLineRef != null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Use parentOrderLineId when adding a line to an existing order.",
        });
      }

      const parentOrderLineId = input.parentOrderLineId ?? null;
      if (input.line.lineType === "primary" && parentOrderLineId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Primary lines cannot have a parent." });
      }
      if (input.line.lineType === "additive" && !parentOrderLineId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Additive lines must attach to a primary mix line.",
        });
      }
      if (parentOrderLineId) {
        const parent = await ctx.repositories.orderLine.getById(parentOrderLineId, ctx.tenantId);
        if (!parent || parent.orderId !== input.orderId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Parent order line does not belong to this order.",
          });
        }
        if (parent.lineType !== "primary" || parent.status !== "active") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Order lines can only attach to an active primary mix line.",
          });
        }
      }

      const resolved = await resolveOrCreateProjectLine(ctx, {
        projectId: order!.projectId,
        customerId: order!.customerId,
        plantId: order!.plantId,
        plantAreaId: plant?.areaId ?? null,
        deliveryDate: new Date(order!.deliveryDate),
        line: input.line,
      });

      const lineId = generateId("orl");
      const line = await ctx.repositories.orderLine.add(
        lineId,
        {
          tenantId: ctx.tenantId,
          orderId: input.orderId,
          projectLineId: resolved.projectLine.id,
          unitPrice: resolved.unitPrice,
          parentOrderLineId,
          createdBy: ctx.user?.id ?? null,
        },
        input.line,
      );

      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user?.id ?? "system",
        resource: "orders",
        action: "write",
        entityType: "order_line",
        entityId: line.id,
        detail: {
          changeType: "add",
          before: null,
          after: line,
          reason: input.reason ?? null,
        },
      });

      ctx.publish(["orders"]);
      return line;
    }),

  /** Update qty / unit / status / notes only. unit_price is frozen. */
  updateLine: permissionProcedure("orders", "write")
    .input(z.object({ lineId: z.string(), changes: orderLineUpdateSchema }))
    .mutation(async ({ ctx, input }) => {
      const before = await ctx.repositories.orderLine.getById(input.lineId, ctx.tenantId);
      if (!before) throwNotFound("OrderLine", input.lineId);

      let after;
      try {
        after = await ctx.repositories.orderLine.update(input.lineId, ctx.tenantId, input.changes);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update line.";
        throw new TRPCError({ code: "BAD_REQUEST", message });
      }
      if (!after) throwNotFound("OrderLine", input.lineId);

      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user?.id ?? "system",
        resource: "orders",
        action: "write",
        entityType: "order_line",
        entityId: input.lineId,
        detail: {
          changeType: "update",
          before,
          after,
          reason: input.changes.reason,
        },
      });

      ctx.publish(["orders"]);
      return after;
    }),

  /** Soft-cancel a line. */
  cancelLine: permissionProcedure("orders", "write")
    .input(z.object({ lineId: z.string(), reason: z.string().min(1).max(1000) }))
    .mutation(async ({ ctx, input }) => {
      const before = await ctx.repositories.orderLine.getById(input.lineId, ctx.tenantId);
      if (!before) throwNotFound("OrderLine", input.lineId);

      const after = await ctx.repositories.orderLine.cancel(input.lineId, ctx.tenantId);
      if (!after) throwNotFound("OrderLine", input.lineId);

      await ctx.repositories.auditLog.append(generateId("aud"), {
        tenantId: ctx.tenantId,
        userId: ctx.user?.id ?? "system",
        resource: "orders",
        action: "delete",
        entityType: "order_line",
        entityId: input.lineId,
        detail: {
          changeType: "cancel",
          before,
          after,
          reason: input.reason,
        },
      });

      ctx.publish(["orders"]);
      return after;
    }),

  /** Audit history for order_lines on this order. */
  lineHistory: permissionProcedure("orders", "read")
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      const lines = await ctx.repositories.orderLine.listByOrder(input.orderId, ctx.tenantId);
      const lineIds = new Set(lines.map((l) => l.id));
      const tenantEntries = await ctx.repositories.auditLog.listByTenant(ctx.tenantId, { limit: 200 });
      return tenantEntries.filter((e) => e.entityType === "order_line" && e.entityId && lineIds.has(e.entityId));
    }),

  update: permissionProcedure("orders", "write")
    .input(orderUpdateInputSchema)
    .mutation(async ({ ctx, input }) => {
      const { orderId, ...data } = input;
      if (data.customerId) {
        const customer = await ctx.repositories.customer.getById(data.customerId, ctx.tenantId);
        if (!customer) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${data.customerId} not found.` });
        }
      }
      if (data.projectId) {
        const project = await ctx.repositories.project.getById(data.projectId, ctx.tenantId);
        if (!project) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Project ${data.projectId} not found.` });
        }
      }
      if (data.plantId) {
        const plant = await ctx.repositories.plant.getById(data.plantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.plantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.order.update(orderId, ctx.tenantId, data);
        if (!updated) throwNotFound("Order", orderId);
        ctx.publish(["orders"]);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "An order with this order number or external ID already exists.");
      }
    }),

  cancel: permissionProcedure("orders", "write")
    .input(z.object({ orderId: z.string(), reason: z.string().max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.order.update(input.orderId, ctx.tenantId, {
        status: "cancelled",
        cancelReason: input.reason,
      });
      if (!updated) throwNotFound("Order", input.orderId);
      ctx.publish(["orders", "tickets"]);
      return updated;
    }),

  hold: permissionProcedure("orders", "write")
    .input(z.object({ orderId: z.string(), reason: z.string().max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      if (order.heldAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Order is already on hold." });
      }
      const updated = await ctx.repositories.order.update(input.orderId, ctx.tenantId, {
        heldAt: new Date(),
        holdReason: input.reason,
      });
      ctx.publish(["orders"]);
      return updated;
    }),

  resume: permissionProcedure("orders", "write")
    .input(z.object({ orderId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      if (!order.heldAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Order is not on hold." });
      }
      const updated = await ctx.repositories.order.update(input.orderId, ctx.tenantId, {
        heldAt: null,
        holdReason: null,
      });
      ctx.publish(["orders"]);
      return updated;
    }),

  release: permissionProcedure("orders", "write")
    .input(z.object({ orderId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      if (order.orderType !== "will_call") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only will-call orders can be released." });
      }
      if (order.releasedAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Order has already been released." });
      }

      await ctx.repositories.order.update(input.orderId, ctx.tenantId, {
        releasedAt: new Date(),
      });

      ctx.publish(["orders"]);
      return { released: true };
    }),

  delete: permissionProcedure("orders", "delete")
    .input(z.object({ orderId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.order.softDelete(input.orderId, ctx.tenantId);
      if (!deleted) throwNotFound("Order", input.orderId);
      ctx.publish(["orders"]);
      return { success: true };
    }),
});
