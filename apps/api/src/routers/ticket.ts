import type { Ticket } from "@dcop/types";
import {
  ticketCreateSchema,
  ticketUpdateSchema,
  ticketExtraCreateSchema,
  ticketAdditiveCreateSchema,
  ticketStatusSchema,
  billingStatusSchema,
  returnReasonSchema,
  rejectReasonSchema,
  cancelReasonSchema,
  checkDispatchDate,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import {
  isValidTransition,
  deriveCompletedFulfilledQuantity,
  getTransitionTimestamps,
  getTruckSyncUpdate,
  getCancelTruckRelease,
  determineInitialStatus,
  deriveBillingStatus,
  getEffectiveOutcomeType,
  getMaxExceptionFulfilledQuantity,
  getTicketPipelineQuantity,
  getTotalFulfilledQuantity,
  isTicketTerminal,
  TICKET_TRANSITIONS,
  hasCancelledOutcome,
  deriveReturnedFulfilledQuantity,
} from "../lib/ticket-state-machine";
import { resolveDriverForTruck } from "../lib/resolve-driver";
import { syncOrderStatus } from "../lib/sync-order-status";

const exceptionResponsibilitySchema = z.enum(["producer", "customer", "disputed"]);
const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date.");
const ticketDateRangeSchema = z.object({
  startDate: dateOnlySchema,
  endDate: dateOnlySchema,
});
const MAX_TICKET_RANGE_DAYS = 31;

function dateStrInTimezone(value: Date, timezone?: string | null) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(timezone ? { timeZone: timezone } : {}),
  }).formatToParts(value);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

const RETURNABLE_TICKET_STATUSES = [
  "batching",
  "loaded",
  "in_transit",
  "at_site",
  "pouring",
  "washing",
  "returning",
  "at_plant",
  "completed",
] as const;

const REJECTABLE_TICKET_STATUSES = [
  "at_site",
  "pouring",
  "washing",
  "returning",
  "at_plant",
  "completed",
] as const;

const PROTECTED_TICKET_UPDATE_FIELDS = [
  "status",
  "billingStatus",
  "fulfilledQuantityYd",
  "outcomeType",
  "responsibility",
  "outcomeAt",
  "outcomeReason",
  "outcomeNotes",
  "outcomeBy",
  "voidedAt",
  "voidedBy",
  "voidReason",
  "assignedTime",
  "batchStartTime",
  "batchEndTime",
  "waterAddedTime",
  "departPlantTime",
  "arriveAtSiteTime",
  "startPourTime",
  "endPourTime",
  "departSiteTime",
  "returnPlantTime",
] as const;

function getProtectedTicketUpdateFields(data: Record<string, unknown>): string[] {
  return PROTECTED_TICKET_UPDATE_FIELDS.filter((field) => data[field] !== undefined);
}

function parseDateOnly(value: string): Date {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Invalid date "${value}". Expected YYYY-MM-DD.`,
    });
  }
  return parsed;
}

function assertValidTicketDateRange(startDate: string, endDate: string): void {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);

  if (start > end) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "startDate must be on or before endDate.",
    });
  }

  const spanDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (spanDays > MAX_TICKET_RANGE_DAYS) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Ticket date ranges cannot exceed ${MAX_TICKET_RANGE_DAYS} days.`,
    });
  }
}

function assertCanSetInitialOutcome(
  ticket: Ticket,
  actionLabel: string,
  eligibleStatuses: readonly string[],
): void {
  if (!eligibleStatuses.includes(ticket.status)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Cannot ${actionLabel} a ticket in "${ticket.status}" status. Eligible: ${eligibleStatuses.join(", ")}.`,
    });
  }

  const currentOutcomeType = getEffectiveOutcomeType(ticket);
  if (currentOutcomeType) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Ticket already has outcome "${currentOutcomeType}".`,
    });
  }

  if (ticket.voidedAt) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Cannot ${actionLabel} a voided ticket.`,
    });
  }
}

function assertValidExceptionFulfilledQuantity(
  ticket: Pick<Ticket, "quantityDischarged">,
  fulfilledQuantityYd: number,
  actionLabel: string,
): void {
  const maxFulfilled = getMaxExceptionFulfilledQuantity(ticket);
  if (fulfilledQuantityYd < 0 || fulfilledQuantityYd > maxFulfilled) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Cannot ${actionLabel} with fulfilled quantity ${fulfilledQuantityYd}. It must be between 0 and discharged quantity ${maxFulfilled}.`,
    });
  }
}

function buildExceptionOutcomeUpdate(args: {
  outcomeType: "returned" | "rejected";
  responsibility: z.infer<typeof exceptionResponsibilitySchema>;
  reason: string;
  notes?: string;
  actorId?: string | null;
  returnReason?: Ticket["returnReason"];
  fulfilledQuantityYd: number;
}) {
  const now = new Date();
  const billingStatus = deriveBillingStatus({
    outcomeType: args.outcomeType,
    responsibility: args.responsibility,
    voidedAt: null,
  });

  return {
    now,
    updateData: {
      outcomeType: args.outcomeType,
      responsibility: args.responsibility,
      outcomeAt: now,
      outcomeBy: args.actorId ?? null,
      outcomeReason: args.reason,
      outcomeNotes: args.notes ?? null,
      billingStatus,
      fulfilledQuantityYd: args.fulfilledQuantityYd,
      ...(args.outcomeType === "returned"
        ? {
            returnReason: args.returnReason ?? null,
            returnNotes: args.notes ?? null,
            returnDisposition: null,
          }
        : {
            returnReason: null,
            returnNotes: null,
            returnDisposition: null,
          }),
    },
  };
}

/**
 * Recalculate order.quantityDelivered from ticket fulfilled quantities,
 * excluding any voided tickets.
 */
async function recalcDelivered(
  orderId: string,
  tenantId: string,
  repos: { order: { update: Function }; ticket: { listByOrder: Function } },
) {
  const orderTickets = await repos.ticket.listByOrder(orderId, tenantId);
  const total = getTotalFulfilledQuantity(orderTickets);
  await repos.order.update(orderId, tenantId, { quantityDelivered: total });
  return total;
}

/**
 * Resolves the default plant for an order using the chain:
 * 1. Order.plantId (explicit plant on the order)
 * 2. Project.defaultPlantId (if project exists)
 * 3. Customer.defaultPlantId
 * 4. First plant in the tenant
 */
async function resolveDefaultPlantId(
  orderPlantId: string | null | undefined,
  projectId: string | null | undefined,
  customerId: string,
  tenantId: string,
  repos: {
    project: { getById: (id: string, tid: string) => Promise<{ defaultPlantId: string | null } | null> };
    customer: { getById: (id: string, tid: string) => Promise<{ defaultPlantId: string | null } | null> };
    plant: { listByTenant: (tid: string) => Promise<{ id: string }[]> };
  },
): Promise<string | null> {
  // 1. Order.plantId (explicit)
  if (orderPlantId) return orderPlantId;
  // 2. Project.defaultPlantId
  if (projectId) {
    const project = await repos.project.getById(projectId, tenantId);
    if (project?.defaultPlantId) return project.defaultPlantId;
  }
  // 3. Customer.defaultPlantId
  const customer = await repos.customer.getById(customerId, tenantId);
  if (customer?.defaultPlantId) return customer.defaultPlantId;
  // 4. First plant in tenant
  const plants = await repos.plant.listByTenant(tenantId);
  return plants.length > 0 ? plants[0].id : null;
}

export const ticketRouter = router({
  // -- Existing live-state queries (dispatcher repo) --

  listToday: permissionProcedure("dispatch", "read").query(({ ctx }) =>
    ctx.repositories.dispatcher.listTodayTickets(ctx.tenantId)),

  listByDateRange: permissionProcedure("dispatch", "read")
    .input(ticketDateRangeSchema)
    .query(({ ctx, input }) => {
      assertValidTicketDateRange(input.startDate, input.endDate);
      return ctx.repositories.dispatcher.listTicketsByDateRange(
        ctx.tenantId,
        input.startDate,
        input.endDate,
      );
    }),

  getById: permissionProcedure("dispatch", "read")
    .input(z.object({ ticketId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.dispatcher.getTicketById(ctx.tenantId, input.ticketId)),

  // -- CRUD queries (ticket-config repo) --

  listByOrder: permissionProcedure("dispatch", "read")
    .input(z.object({ orderId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listByOrder(input.orderId, ctx.tenantId)),

  listByDriver: permissionProcedure("dispatch", "read")
    .input(z.object({ driverId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listByDriver(input.driverId, ctx.tenantId)),

  listByStatus: permissionProcedure("dispatch", "read")
    .input(z.object({ status: z.string() }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticket.listByStatus(ctx.tenantId, input.status)),

  // -- Driver hours (computed from tickets) --

  getDriverHoursToday: permissionProcedure("dispatch", "read")
    .input(z.object({ driverId: z.string(), date: z.string() }))
    .query(async ({ ctx, input }) => {
      const dayStart = new Date(input.date + "T00:00:00Z");
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

      const tickets = await ctx.repositories.ticket.listByDriverAndDate(
        ctx.tenantId, input.driverId, dayStart, dayEnd,
      );

      const now = new Date();
      let totalMinutes = 0;
      let tripsCompleted = 0;
      let currentTicketId: string | null = null;

      for (const t of tickets) {
        if (t.status === "completed" && t.assignedTime && t.returnPlantTime) {
          totalMinutes += (t.returnPlantTime.getTime() - t.assignedTime.getTime()) / 60000;
          tripsCompleted++;
        } else if (t.assignedTime && !t.returnPlantTime && t.status !== "completed") {
          totalMinutes += (now.getTime() - t.assignedTime.getTime()) / 60000;
          currentTicketId = t.id;
        }
      }

      const driver = await ctx.repositories.worker.getById(input.driverId, ctx.tenantId);
      const hoursLimit = driver?.hoursDailyLimit ?? 11;
      const hoursUsed = totalMinutes / 60;

      return {
        hoursUsed: Math.round(hoursUsed * 100) / 100,
        hoursRemaining: Math.round((hoursLimit - hoursUsed) * 100) / 100,
        hoursLimit,
        tripsCompleted,
        currentTicketId,
      };
    }),

  // -- Plant resolution for dispatch UI --

  resolveDefaultPlant: permissionProcedure("dispatch", "read")
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      const plantId = await resolveDefaultPlantId(
        order!.plantId, order!.projectId, order!.customerId, ctx.tenantId, ctx.repositories,
      );
      return { plantId };
    }),

  // -- Queue All Loads (create scheduled tickets without truck/driver) --

  queueAll: permissionProcedure("dispatch", "write")
    .input(z.object({
      orderId: z.string(),
      loads: z.array(z.object({
        loadNumber: z.number().int().min(1),
        totalLoads: z.number().int().min(1),
        quantityYd: z.number().min(0),
        scheduledTime: z.coerce.date(),
      })).min(1).max(50),
    }))
    .mutation(async ({ ctx, input }) => {
      // Validate orderId FK
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Order ${input.orderId} not found.` });
      }

      // Block dispatch for past-dated orders
      const dateCheck = checkDispatchDate(order.deliveryDate);
      if (dateCheck.result === "block") {
        throw new TRPCError({ code: "BAD_REQUEST", message: dateCheck.message });
      }

      // Block queuing if order is on hold
      if (order.heldAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot queue loads — this order is on hold." });
      }

      // Resolve default plant via chain: order → project → customer → first plant
      const plantId = await resolveDefaultPlantId(
        order.plantId, order.projectId, order.customerId, ctx.tenantId, ctx.repositories,
      );
      if (!plantId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No plant found. Please configure a default plant." });
      }

      // Resolve the primary mix from the order's first 'primary' order_line.
      const orderLines = await ctx.repositories.orderLine.listByOrder(order.id, ctx.tenantId);
      const primaryLine = orderLines.find((l) => l.lineType === "primary" && l.status !== "cancelled");
      if (!primaryLine) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Order has no primary mix line; cannot queue loads.",
        });
      }
      const mix = await ctx.repositories.mix.getById(primaryLine.productId, ctx.tenantId);
      if (!mix) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${primaryLine.productId} not found.` });
      }

      // Create all tickets as scheduled (no truck, no driver)
      const created = [];
      for (const load of input.loads) {
        const id = generateId("tkt");
        const ticketNumber = String(await ctx.repositories.sequence.nextVal(ctx.tenantId, "ticket"));
        try {
          const ticket = await ctx.repositories.ticket.create(id, ctx.tenantId, ticketNumber, {
            orderId: order.id,
            customerId: order.customerId,
            projectId: order.projectId ?? undefined,
            mixId: primaryLine.productId,
            plantId,
            truckId: null,
            driverId: null,
            loadNumber: load.loadNumber,
            totalLoads: load.totalLoads,
            quantityYd: load.quantityYd,
            quantityOrdered: order.quantityOrdered,
            quantityUnit: order.quantityUnit,
            scheduledTime: load.scheduledTime,
            status: determineInitialStatus(),
            createdBy: "manual",
          });
          created.push(ticket);
        } catch (err) {
          handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
        }
      }

      // Sync order status (draft/confirmed → scheduled)
      await syncOrderStatus(input.orderId, ctx.tenantId, ctx.repositories);

      ctx.publish(["tickets", "orders"]);
      return created;
    }),

  // -- Status transition (state machine) --

  transition: permissionProcedure("dispatch", "write")
    .input(z.object({
      ticketId: z.string(),
      toStatus: ticketStatusSchema,
      driverId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      // Block transitions on cancelled tickets
      if (hasCancelledOutcome(ticket!)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ticket has been cancelled. Cannot transition.",
        });
      }

      // Validate transition
      if (!isValidTransition(ticket!.status, input.toStatus)) {
        const allowed = TICKET_TRANSITIONS[ticket!.status] ?? [];
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from "${ticket!.status}" to "${input.toStatus}". Allowed: ${allowed.join(", ") || "none"}.`,
        });
      }

      // Guard: cannot move to "assigned" without a truck
      if (input.toStatus === "assigned" && !ticket!.truckId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot assign a ticket without a truck. Assign a truck first.",
        });
      }

      // Guard: prevent double-dispatch — reject if truck is already on another load
      if (input.toStatus === "assigned" && ticket!.truckId) {
        const truck = await ctx.repositories.truck.getById(ticket!.truckId, ctx.tenantId);
        if (truck?.currentTicketId) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `Truck ${truck.truckNumber} was just dispatched on another load. Refresh and try again.`,
          });
        }
      }

      // Guard: cannot dispatch if order is on hold or unreleased will-call
      if (input.toStatus === "assigned") {
        const order = await ctx.repositories.order.getById(ticket!.orderId, ctx.tenantId);
        if (order?.heldAt) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot dispatch — this order is on hold." });
        }
        if (order?.orderType === "will_call" && !order.releasedAt) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Cannot dispatch — this is a will-call order. Release it first.",
          });
        }
      }

      const now = new Date();
      const timestamps = getTransitionTimestamps(ticket!.status, input.toStatus, now);

      // Build the update payload
      const updateData: Record<string, unknown> = {
        status: input.toStatus,
        ...timestamps,
      };

      // Set driver if assigning
      if (input.toStatus === "assigned" && input.driverId) {
        updateData.driverId = input.driverId;
        updateData.assignedTime = now;
      }

      // Auto-derive billing on completion
      if (input.toStatus === "completed" && !getEffectiveOutcomeType(ticket!) && !ticket!.voidedAt) {
        updateData.billingStatus = "ready_to_bill";
      }

      if (input.toStatus === "completed") {
        const deliveredQty = deriveCompletedFulfilledQuantity(ticket!);
        updateData.quantityDischarged = deliveredQty;
        updateData.fulfilledQuantityYd = deliveredQty;
      }

      // Update ticket
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);

      // Sync truck status
      const truckUpdate = getTruckSyncUpdate(
        { id: ticket!.id, truckId: ticket!.truckId, driverId: input.driverId ?? ticket!.driverId, quantityYd: ticket!.quantityYd },
        input.toStatus,
      );
      if (truckUpdate && ticket!.truckId) {
        await ctx.repositories.truck.updateLiveStatus(ticket!.truckId, ctx.tenantId, truckUpdate);
      }

      // On completion: update order's quantityDelivered
      if (input.toStatus === "completed") {
        const totalDelivered = await recalcDelivered(ticket!.orderId, ctx.tenantId, ctx.repositories);
        await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
          cumulativeDelivered: totalDelivered,
        });
      }

      // Sync order status based on all ticket states
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);

      ctx.publish(["tickets", "trucks", "orders"]);
      return updated;
    }),

  create: permissionProcedure("dispatch", "write")
    .input(ticketCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate orderId FK
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Order ${input.orderId} not found.` });
      }

      // Block dispatch for past-dated orders
      const dateCheck = checkDispatchDate(order.deliveryDate);
      if (dateCheck.result === "block") {
        throw new TRPCError({ code: "BAD_REQUEST", message: dateCheck.message });
      }

      // Block dispatch if order is on hold
      if (order.heldAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot dispatch — this order is on hold." });
      }

      // Block truck assignment on unreleased will-call orders
      if (input.truckId && order.orderType === "will_call" && !order.releasedAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot dispatch — this is a will-call order. Release it first.",
        });
      }

      // Validate customerId FK
      const customer = await ctx.repositories.customer.getById(input.customerId, ctx.tenantId);
      if (!customer) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${input.customerId} not found.` });
      }
      // Validate plantId FK + scope
      assertPlantInScope(ctx.session, input.plantId);
      const plant = await ctx.repositories.plant.getById(input.plantId, ctx.tenantId);
      if (!plant) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${input.plantId} not found.` });
      }
      // Validate truckId FK (optional — null for queued loads)
      let truck = null;
      if (input.truckId) {
        truck = await ctx.repositories.truck.getById(input.truckId, ctx.tenantId);
        if (!truck) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Truck ${input.truckId} not found.` });
        }
      }
      // Resolve mixId: explicit input wins; otherwise derive from order's primary order_line.
      let mixId = input.mixId;
      if (!mixId) {
        const lines = await ctx.repositories.orderLine.listByOrder(input.orderId, ctx.tenantId);
        const primaryLine = lines.find((l) => l.lineType === "primary" && l.status !== "cancelled");
        if (!primaryLine) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Order has no primary mix line; cannot dispatch ticket.",
          });
        }
        mixId = primaryLine.productId;
      }
      const mix = await ctx.repositories.mix.getById(mixId, ctx.tenantId);
      if (!mix) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${mixId} not found.` });
      }
      // Validate optional FKs
      const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
      const tenantTimezone = tenant?.timezone ?? "UTC";

      if (input.driverId) {
        const driver = await ctx.repositories.worker.getById(input.driverId, ctx.tenantId);
        if (!driver) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Driver ${input.driverId} not found.` });
        }
        // Warn if driver is not scheduled today (soft validation — does not block)
        const ticketDate = dateStrInTimezone(new Date(input.scheduledTime), tenantTimezone);
        if (ticketDate) {
          const assignments = await ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, ticketDate);
          const driverAssignment = assignments.find((a) => a.workerId === input.driverId && !a.isOff);
          if (!driverAssignment) {
            // Log warning but don't block — dispatcher may override
          }
        }
      }
      if (input.projectId) {
        const project = await ctx.repositories.project.getById(input.projectId, ctx.tenantId);
        if (!project) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Project ${input.projectId} not found.` });
        }
      }

      // Auto-determine initial status: assigned if truck+driver set, scheduled otherwise
      // Resolve driver via chain: explicit input → schedule override → truck default driver
      let effectiveDriverId = input.driverId ?? null;
      if (input.truckId && !effectiveDriverId) {
        const ticketDate = dateStrInTimezone(new Date(input.scheduledTime), tenantTimezone);
        effectiveDriverId = await resolveDriverForTruck(
          input.truckId, ticketDate, ctx.tenantId, ctx.repositories,
        );
      }
      const initialStatus = determineInitialStatus(input.truckId, effectiveDriverId);

      const id = generateId("tkt");
      const ticketNumber = String(await ctx.repositories.sequence.nextVal(ctx.tenantId, "ticket"));
      const now = new Date();
      try {
        let created = await ctx.repositories.ticket.create(id, ctx.tenantId, ticketNumber, {
          ...input,
          mixId,
          driverId: effectiveDriverId,
          status: initialStatus,
        });

        // If assigned, set assignedTime and sync truck
        if (initialStatus === "assigned" && input.truckId) {
          created = (await ctx.repositories.ticket.update(id, ctx.tenantId, { assignedTime: now })) ?? created;
          const truckSync = getTruckSyncUpdate(
            { id, truckId: input.truckId, driverId: effectiveDriverId, quantityYd: input.quantityYd },
            "assigned",
          );
          if (truckSync) {
            await ctx.repositories.truck.updateLiveStatus(input.truckId, ctx.tenantId, truckSync);
          }
        }

        // Sync order status (e.g. draft/confirmed → scheduled, or → in_progress if assigned)
        await syncOrderStatus(input.orderId, ctx.tenantId, ctx.repositories);

        ctx.publish(["tickets", "trucks", "orders"]);
        return created;
      } catch (err) {
        handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
      }
    }),

  createBatch: permissionProcedure("dispatch", "write")
    .input(z.object({ tickets: z.array(ticketCreateSchema).min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      // Collect unique FK IDs for batch validation
      const orderIds = new Set<string>();
      const customerIds = new Set<string>();
      const plantIds = new Set<string>();
      const truckIds = new Set<string>();
      const mixIds = new Set<string>();
      const driverIds = new Set<string>();
      const projectIds = new Set<string>();

      for (const t of input.tickets) {
        orderIds.add(t.orderId);
        customerIds.add(t.customerId);
        plantIds.add(t.plantId);
        if (t.truckId) truckIds.add(t.truckId);
        if (t.mixId) mixIds.add(t.mixId);
        if (t.driverId) driverIds.add(t.driverId);
        if (t.projectId) projectIds.add(t.projectId);
      }

      // Validate all unique FKs
      for (const oid of orderIds) {
        const order = await ctx.repositories.order.getById(oid, ctx.tenantId);
        if (!order) throw new TRPCError({ code: "BAD_REQUEST", message: `Order ${oid} not found.` });
      }
      for (const cid of customerIds) {
        const customer = await ctx.repositories.customer.getById(cid, ctx.tenantId);
        if (!customer) throw new TRPCError({ code: "BAD_REQUEST", message: `Customer ${cid} not found.` });
      }
      for (const pid of plantIds) {
        const plant = await ctx.repositories.plant.getById(pid, ctx.tenantId);
        if (!plant) throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${pid} not found.` });
      }
      for (const tid of truckIds) {
        const truck = await ctx.repositories.truck.getById(tid, ctx.tenantId);
        if (!truck) throw new TRPCError({ code: "BAD_REQUEST", message: `Truck ${tid} not found.` });
      }
      for (const mid of mixIds) {
        const mix = await ctx.repositories.mix.getById(mid, ctx.tenantId);
        if (!mix) throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${mid} not found.` });
      }
      for (const did of driverIds) {
        const driver = await ctx.repositories.worker.getById(did, ctx.tenantId);
        if (!driver) throw new TRPCError({ code: "BAD_REQUEST", message: `Driver ${did} not found.` });
      }
      for (const pid of projectIds) {
        const project = await ctx.repositories.project.getById(pid, ctx.tenantId);
        if (!project) throw new TRPCError({ code: "BAD_REQUEST", message: `Project ${pid} not found.` });
      }

      // Create all tickets — derive missing mixId from the order's primary order_line.
      const primaryMixByOrder = new Map<string, string>();
      for (const oid of orderIds) {
        const lines = await ctx.repositories.orderLine.listByOrder(oid, ctx.tenantId);
        const primary = lines.find((l) => l.lineType === "primary" && l.status !== "cancelled");
        if (primary) primaryMixByOrder.set(oid, primary.productId);
      }
      const created = [];
      for (const t of input.tickets) {
        const resolvedMixId = t.mixId ?? primaryMixByOrder.get(t.orderId);
        if (!resolvedMixId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Order ${t.orderId} has no primary mix line; cannot dispatch ticket.`,
          });
        }
        const id = generateId("tkt");
        const ticketNumber = String(await ctx.repositories.sequence.nextVal(ctx.tenantId, "ticket"));
        try {
          const ticket = await ctx.repositories.ticket.create(id, ctx.tenantId, ticketNumber, {
            ...t,
            mixId: resolvedMixId,
          });
          created.push(ticket);
        } catch (err) {
          handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
        }
      }
      ctx.publish(["tickets", "orders"]);
      return created;
    }),

  update: permissionProcedure("dispatch", "write")
    .input(z.object({ ticketId: z.string() }).merge(ticketUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { ticketId, ...data } = input;
      const protectedFields = getProtectedTicketUpdateFields(data as Record<string, unknown>);
      if (protectedFields.length > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `ticket.update cannot modify lifecycle fields (${protectedFields.join(", ")}). Use transition, cancel, markReturned, markRejected, void, or updateBillingStatus instead.`,
        });
      }
      // Validate FKs if being updated
      if (data.truckId) {
        const truck = await ctx.repositories.truck.getById(data.truckId, ctx.tenantId);
        if (!truck) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Truck ${data.truckId} not found.` });
        }
      }
      if (data.driverId) {
        const driver = await ctx.repositories.worker.getById(data.driverId, ctx.tenantId);
        if (!driver) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Driver ${data.driverId} not found.` });
        }
      }
      if (data.mixId) {
        const mix = await ctx.repositories.mix.getById(data.mixId, ctx.tenantId);
        if (!mix) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${data.mixId} not found.` });
        }
      }
      if (data.plantId) {
        const plant = await ctx.repositories.plant.getById(data.plantId, ctx.tenantId);
        if (!plant) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Plant ${data.plantId} not found.` });
        }
      }
      try {
        const updated = await ctx.repositories.ticket.update(ticketId, ctx.tenantId, data);
        if (!updated) throwNotFound("Ticket", ticketId);
        ctx.publish(["tickets"]);
        return updated;
      } catch (err) {
        handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
      }
    }),

  cancel: permissionProcedure("dispatch", "write")
    .input(z.object({
      ticketId: z.string(),
      reason: cancelReasonSchema,
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      // Cancel only allowed pre-loading (scheduled/assigned) — once concrete is in the drum, use reject
      if (!["scheduled", "assigned"].includes(ticket!.status)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot cancel a ticket in "${ticket!.status}" status. Cancel is only allowed for scheduled or assigned tickets.`,
        });
      }
      const currentOutcomeType = getEffectiveOutcomeType(ticket!);
      // Cannot cancel a ticket that already has an outcome
      if (currentOutcomeType) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Ticket already has outcome "${currentOutcomeType}".`,
        });
      }
      // Cannot cancel a voided ticket
      if (ticket!.voidedAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot cancel a voided ticket." });
      }

      const now = new Date();
      const outcomeType = "cancelled" as const;
      const responsibility = "none" as const;
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        // Outcome — do NOT change operational status
        outcomeType,
        responsibility,
        outcomeAt: now,
        outcomeBy: ctx.user?.id ?? null,
        outcomeReason: input.reason,
        outcomeNotes: input.notes ?? null,
        billingStatus: deriveBillingStatus({ outcomeType, responsibility, voidedAt: null }),
        fulfilledQuantityYd: 0,
        returnReason: null,
        returnNotes: null,
        returnDisposition: null,
      });

      // Release truck if assigned
      if (ticket!.truckId) {
        const truckRelease = getCancelTruckRelease(ticket!);
        if (truckRelease) {
          await ctx.repositories.truck.updateLiveStatus(ticket!.truckId, ctx.tenantId, truckRelease);
        }
      }

      await recalcDelivered(ticket!.orderId, ctx.tenantId, ctx.repositories);
      // Sync order status (may cancel order if all tickets are now terminal)
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders", "trucks"]);
      return updated;
    }),

  // Temporary billing boundary: admin-gated until a dedicated billing role exists.
  void: permissionProcedure("billing", "write")
    .input(z.object({
      ticketId: z.string(),
      reason: z.string().max(2000),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      // Void is a flag — only allowed on terminal tickets that aren't already voided
      if (!isTicketTerminal(ticket!)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only terminal tickets (completed or cancelled) can be voided.",
        });
      }
      if (ticket!.voidedAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket has already been voided." });
      }
      // Set void flags — do NOT change operational status
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        billingStatus: "not_billable",
        voidedAt: new Date(),
        voidedBy: ctx.user?.id ?? null,
        voidReason: input.reason,
      });
      await recalcDelivered(ticket!.orderId, ctx.tenantId, ctx.repositories);
      // Sync order status (may complete or cancel order if all tickets are terminal)
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  markReturned: permissionProcedure("dispatch", "write")
    .input(z.object({
      ticketId: z.string(),
      reason: returnReasonSchema,
      responsibility: exceptionResponsibilitySchema,
      fulfilledQuantityYd: z.number().min(0).optional(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      assertCanSetInitialOutcome(ticket!, "mark returned", RETURNABLE_TICKET_STATUSES);
      const fulfilledQuantityYd = deriveReturnedFulfilledQuantity(ticket!, input.fulfilledQuantityYd);
      assertValidExceptionFulfilledQuantity(ticket!, fulfilledQuantityYd, "mark returned");

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "returned",
        responsibility: input.responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        returnReason: input.reason,
        fulfilledQuantityYd,
      });

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);
      const totalDelivered = await recalcDelivered(ticket!.orderId, ctx.tenantId, ctx.repositories);
      await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        cumulativeDelivered: totalDelivered,
      });
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  markRejected: permissionProcedure("dispatch", "write")
    .input(z.object({
      ticketId: z.string(),
      reason: rejectReasonSchema,
      responsibility: exceptionResponsibilitySchema,
      fulfilledQuantityYd: z.number().min(0),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      assertCanSetInitialOutcome(ticket!, "mark rejected", REJECTABLE_TICKET_STATUSES);
      assertValidExceptionFulfilledQuantity(ticket!, input.fulfilledQuantityYd, "mark rejected");

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "rejected",
        responsibility: input.responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        fulfilledQuantityYd: input.fulfilledQuantityYd,
      });

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);
      const totalDelivered = await recalcDelivered(ticket!.orderId, ctx.tenantId, ctx.repositories);
      await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        cumulativeDelivered: totalDelivered,
      });
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  updateBillingStatus: permissionProcedure("billing", "write")
    .input(z.object({
      ticketId: z.string(),
      billingStatus: billingStatusSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        billingStatus: input.billingStatus,
      });
      ctx.publish(["tickets"]);
      return updated;
    }),

  delete: permissionProcedure("dispatch", "write")
    .input(z.object({ ticketId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.repositories.ticket.softDelete(input.ticketId, ctx.tenantId);
      if (!deleted) throwNotFound("Ticket", input.ticketId);
      return { success: true };
    }),

  // -- Ticket Extras --

  listExtras: permissionProcedure("dispatch", "read")
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ ctx, input }) => {
      // Verify ticket belongs to tenant
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      return ctx.repositories.ticket.listExtras(input.ticketId);
    }),

  addExtra: permissionProcedure("dispatch", "write")
    .input(ticketExtraCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate ticketId belongs to tenant
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Ticket ${input.ticketId} not found.` });
      }
      // Validate extraId FK
      const extra = await ctx.repositories.extra.getById(input.extraId, ctx.tenantId);
      if (!extra) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Extra ${input.extraId} not found.` });
      }
      const id = generateId("txe");
      return ctx.repositories.ticket.addExtra(id, input);
    }),

  removeExtra: permissionProcedure("dispatch", "write")
    .input(z.object({ ticketExtraId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const removed = await ctx.repositories.ticket.removeExtra(input.ticketExtraId);
      if (!removed) throwNotFound("TicketExtra", input.ticketExtraId);
      return { success: true };
    }),

  // -- Ticket Additives --

  listAdditives: permissionProcedure("dispatch", "read")
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ ctx, input }) => {
      // Verify ticket belongs to tenant
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      return ctx.repositories.ticket.listAdditives(input.ticketId);
    }),

  addAdditive: permissionProcedure("dispatch", "write")
    .input(ticketAdditiveCreateSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate ticketId belongs to tenant
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Ticket ${input.ticketId} not found.` });
      }
      // Validate additiveId FK
      const additive = await ctx.repositories.additive.getById(input.additiveId, ctx.tenantId);
      if (!additive) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Additive ${input.additiveId} not found.` });
      }
      const id = generateId("txa");
      return ctx.repositories.ticket.addAdditive(id, input);
    }),

  removeAdditive: permissionProcedure("dispatch", "write")
    .input(z.object({ ticketAdditiveId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const removed = await ctx.repositories.ticket.removeAdditive(input.ticketAdditiveId);
      if (!removed) throwNotFound("TicketAdditive", input.ticketAdditiveId);
      return { success: true };
    }),
});
