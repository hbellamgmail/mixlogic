import { orderCreateSchema, orderUpdateSchema } from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";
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

  listByJob: permissionProcedure("orders", "read")
    .input(z.object({ jobId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.order.listByJob(input.jobId, ctx.tenantId)),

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

  create: permissionProcedure("orders", "write")
    .input(orderCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate customerId FK
      const customer = await ctx.repositories.customer.getById(input.customerId, ctx.tenantId);
      if (!customer) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${input.customerId} not found.` });
      }
      // Validate jobId FK
      if (input.jobId) {
        const job = await ctx.repositories.job.getById(input.jobId, ctx.tenantId);
        if (!job) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Job ${input.jobId} not found.` });
        }
      }
      // Validate plantId FK
      if (input.plantId) {
        const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.plantId} not found.` });
        }
      }
      // Validate mixId FK
      const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
      if (!mix) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${input.mixId} not found.` });
      }
      // Validate additiveIds FK
      if (input.additiveIds && input.additiveIds.length > 0) {
        for (const additiveId of input.additiveIds) {
          const additive = await ctx.repositories.additive.getById(additiveId, ctx.tenantId);
          if (!additive) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Additive ${additiveId} not found.` });
          }
        }
      }
      const id = generateId("ord");
      const seq = await ctx.repositories.sequence.nextVal(ctx.tenantId, "order");
      const orderNumber = String(seq);
      try {
        const created = await ctx.repositories.order.create(id, ctx.tenantId, orderNumber, input);
        ctx.publish(["orders"]);
        return created;
      } catch (err) {
        handleUniqueConstraint(err, "An order with this order number or external ID already exists.");
      }
    }),

  update: permissionProcedure("orders", "write")
    .input(z.object({ orderId: z.string() }).merge(orderUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { orderId, ...data } = input;
      if (data.customerId) {
        const customer = await ctx.repositories.customer.getById(data.customerId, ctx.tenantId);
        if (!customer) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${data.customerId} not found.` });
        }
      }
      if (data.jobId) {
        const job = await ctx.repositories.job.getById(data.jobId, ctx.tenantId);
        if (!job) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Job ${data.jobId} not found.` });
        }
      }
      if (data.plantId) {
        const plant = await ctx.repositories.plant.getById(data.plantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.plantId} not found.` });
        }
      }
      if (data.mixId) {
        const mix = await ctx.repositories.mix.getById(data.mixId, ctx.tenantId);
        if (!mix) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${data.mixId} not found.` });
        }
      }
      if (data.additiveIds && data.additiveIds.length > 0) {
        for (const additiveId of data.additiveIds) {
          const additive = await ctx.repositories.additive.getById(additiveId, ctx.tenantId);
          if (!additive) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Additive ${additiveId} not found.` });
          }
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

  delete: permissionProcedure("orders", "write")
    .input(z.object({ orderId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.order.softDelete(input.orderId, ctx.tenantId);
      if (!deleted) throwNotFound("Order", input.orderId);
      ctx.publish(["orders"]);
      return { success: true };
    }),
});
