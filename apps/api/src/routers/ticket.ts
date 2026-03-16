import {
  ticketCreateSchema,
  ticketUpdateSchema,
  ticketExtraCreateSchema,
  ticketAdditiveCreateSchema,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";

export const ticketRouter = router({
  // -- Existing live-state queries (dispatcher repo) --

  listToday: authedProcedure.query(({ ctx }) =>
    ctx.repositories.dispatcher.listTodayTickets(ctx.tenantId)),

  getById: authedProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.dispatcher.getTicketById(ctx.tenantId, input.ticketId)),

  // -- CRUD queries (ticket-config repo) --

  listByOrder: authedProcedure
    .input(z.object({ orderId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listByOrder(input.orderId, ctx.tenantId)),

  listByDriver: authedProcedure
    .input(z.object({ driverId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listByDriver(input.driverId, ctx.tenantId)),

  listByStatus: authedProcedure
    .input(z.object({ status: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listByStatus(ctx.tenantId, input.status)),

  create: dispatcherProcedure
    .input(ticketCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate orderId FK
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Order ${input.orderId} not found.` });
      }
      // Validate customerId FK
      const customer = await ctx.repositories.customer.getById(input.customerId, ctx.tenantId);
      if (!customer) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${input.customerId} not found.` });
      }
      // Validate plantId FK
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.plantId} not found.` });
      }
      // Validate mixId FK
      const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
      if (!mix) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${input.mixId} not found.` });
      }
      const id = generateId("tkt");
      try {
        return await ctx.repositories.ticket.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ ticketId: z.string() }).merge(ticketUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { ticketId, ...data } = input;
      try {
        const updated = await ctx.repositories.ticket.update(ticketId, ctx.tenantId, data);
        if (!updated) throwNotFound("Ticket", ticketId);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
      }
    }),

  cancel: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      reason: z.enum([
        "customer_request", "credit_hold", "weather",
        "plant_breakdown", "truck_unavailable", "dispatcher_decision",
        "duplicate", "other",
      ]),
      chargeType: z.enum(["none", "partial", "full"]).default("none"),
    }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        status: "cancelled",
        cancelledAt: new Date(),
        cancelledBy: ctx.user?.id ?? null,
        cancelReason: input.reason,
        cancelChargeType: input.chargeType,
      });
      if (!updated) throwNotFound("Ticket", input.ticketId);
      return updated;
    }),

  void: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      reason: z.string().max(2000),
    }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        status: "void",
        billingStatus: "not_billable",
        voidedAt: new Date(),
        voidedBy: ctx.user?.id ?? null,
        voidReason: input.reason,
      });
      if (!updated) throwNotFound("Ticket", input.ticketId);
      return updated;
    }),

  delete: dispatcherProcedure
    .input(z.object({ ticketId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.ticket.softDelete(input.ticketId, ctx.tenantId);
      if (!deleted) throwNotFound("Ticket", input.ticketId);
      return { success: true };
    }),

  // -- Ticket Extras --

  listExtras: authedProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listExtras(input.ticketId)),

  addExtra: dispatcherProcedure
    .input(ticketExtraCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("txe");
      return ctx.repositories.ticket.addExtra(id, input);
    }),

  removeExtra: dispatcherProcedure
    .input(z.object({ ticketExtraId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const removed = await ctx.repositories.ticket.removeExtra(input.ticketExtraId);
      if (!removed) throwNotFound("TicketExtra", input.ticketExtraId);
      return { success: true };
    }),

  // -- Ticket Additives --

  listAdditives: authedProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listAdditives(input.ticketId)),

  addAdditive: dispatcherProcedure
    .input(ticketAdditiveCreateSchema)
    .mutation(async ({ ctx, input }) => {
      const id = generateId("txa");
      return ctx.repositories.ticket.addAdditive(id, input);
    }),

  removeAdditive: dispatcherProcedure
    .input(z.object({ ticketAdditiveId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const removed = await ctx.repositories.ticket.removeAdditive(input.ticketAdditiveId);
      if (!removed) throwNotFound("TicketAdditive", input.ticketAdditiveId);
      return { success: true };
    }),
});
