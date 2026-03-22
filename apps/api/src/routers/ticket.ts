import type { BillingStatus, Ticket } from "@dcop/types";
import {
  ticketCreateSchema,
  ticketUpdateSchema,
  ticketExtraCreateSchema,
  ticketAdditiveCreateSchema,
  ticketStatusSchema,
  ticketOutcomeSchema,
  billingStatusSchema,
  returnReasonSchema,
  rejectReasonSchema,
  cancelReasonSchema,
  checkDispatchDate,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import {
  isValidTransition,
  getTransitionTimestamps,
  getTruckSyncUpdate,
  getCancelTruckRelease,
  determineInitialStatus,
  deriveBillingStatus,
  getEffectiveOutcomeType,
  getLegacyOutcome,
  isBillingLocked,
  isTicketTerminal,
  TICKET_TRANSITIONS,
  hasCancelledOutcome,
} from "../lib/ticket-state-machine";
import { resolveDriverForTruck } from "../lib/resolve-driver";
import { syncOrderStatus } from "../lib/sync-order-status";

const REJECTION_RESPONSIBILITY_BY_BILLING = {
  billable: "customer",
  not_billable: "producer",
  disputed: "disputed",
} as const;

const exceptionResponsibilitySchema = z.enum(["producer", "customer", "disputed"]);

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

const LEGACY_REJECTABLE_TICKET_STATUSES = [
  "in_transit",
  ...REJECTABLE_TICKET_STATUSES,
] as const;

const PROTECTED_TICKET_UPDATE_FIELDS = [
  "status",
  "billingStatus",
  "heldAt",
  "outcomeType",
  "responsibility",
  "outcome",
  "outcomeAt",
  "outcomeReason",
  "outcomeNotes",
  "outcomeBy",
  "voidedAt",
  "voidedBy",
  "voidReason",
  "cancelledAt",
  "cancelledBy",
  "cancelReason",
  "cancelChargeType",
  "rejectedAt",
  "rejectReason",
  "rejectNotes",
  "rejectFault",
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

function buildExceptionOutcomeUpdate(args: {
  outcomeType: "returned" | "rejected";
  responsibility: z.infer<typeof exceptionResponsibilitySchema>;
  reason: string;
  notes?: string;
  actorId?: string | null;
  returnReason?: Ticket["returnReason"];
  rejectReason?: Ticket["rejectReason"];
}) {
  const now = new Date();
  const outcome = getLegacyOutcome(args.outcomeType, args.responsibility);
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
      outcome,
      outcomeAt: now,
      outcomeBy: args.actorId ?? null,
      outcomeReason: args.reason,
      outcomeNotes: args.notes ?? null,
      billingStatus,
      ...(args.outcomeType === "returned"
        ? {
            returnReason: args.returnReason ?? null,
            returnNotes: args.notes ?? null,
            rejectedAt: null,
            rejectReason: null,
            rejectNotes: null,
            rejectFault: null,
          }
        : {
            rejectedAt: now,
            rejectReason: args.rejectReason ?? null,
            rejectNotes: args.notes ?? null,
            rejectFault: args.responsibility,
          }),
    },
  };
}

/**
 * Recalculate order.quantityDelivered from completed tickets, excluding a
 * ticket that is being voided/cancelled. Called when voiding or cancelling a
 * previously-completed ticket.
 */
async function recalcDelivered(
  orderId: string,
  tenantId: string,
  excludeTicketId: string,
  repos: { order: { update: Function }; ticket: { listByOrder: Function } },
) {
  const orderTickets = await repos.ticket.listByOrder(orderId, tenantId);
  const total = orderTickets.reduce((sum: number, t: Pick<Ticket, "id" | "status" | "outcome" | "outcomeType" | "voidedAt" | "quantityDischarged" | "quantityYd">) => {
    if (t.id === excludeTicketId) return sum;
    // Only count completed tickets that aren't cancelled or voided
    if (t.status === "completed" && !hasCancelledOutcome(t) && !t.voidedAt) {
      return sum + (t.quantityDischarged ?? t.quantityYd);
    }
    return sum;
  }, 0);
  await repos.order.update(orderId, tenantId, { quantityDelivered: total });
}

/**
 * Resolves the default plant for an order using the chain:
 * 1. Order.plantId (explicit plant on the order)
 * 2. Job.defaultPlantId (if job exists)
 * 3. Customer.defaultPlantId
 * 4. First plant in the tenant
 */
async function resolveDefaultPlantId(
  orderPlantId: string | null | undefined,
  jobId: string | null | undefined,
  customerId: string,
  tenantId: string,
  repos: {
    job: { getById: (id: string, tid: string) => Promise<{ defaultPlantId: string | null } | null> };
    customer: { getById: (id: string, tid: string) => Promise<{ defaultPlantId: string | null } | null> };
    plant: { listByTenant: (tid: string) => Promise<{ id: string }[]> };
  },
): Promise<string | null> {
  // 1. Order.plantId (explicit)
  if (orderPlantId) return orderPlantId;
  // 2. Job.defaultPlantId
  if (jobId) {
    const job = await repos.job.getById(jobId, tenantId);
    if (job?.defaultPlantId) return job.defaultPlantId;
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

  // -- Driver hours (computed from tickets) --

  getDriverHoursToday: authedProcedure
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

  resolveDefaultPlant: authedProcedure
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.repositories.order.getById(input.orderId, ctx.tenantId);
      if (!order) throwNotFound("Order", input.orderId);
      const plantId = await resolveDefaultPlantId(
        order!.plantId, order!.jobId, order!.customerId, ctx.tenantId, ctx.repositories,
      );
      return { plantId };
    }),

  // -- Queue All Loads (create scheduled tickets without truck/driver) --

  queueAll: dispatcherProcedure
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

      // Resolve default plant via chain: order → job → customer → first plant
      const plantId = await resolveDefaultPlantId(
        order.plantId, order.jobId, order.customerId, ctx.tenantId, ctx.repositories,
      );
      if (!plantId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No plant found. Please configure a default plant." });
      }

      // Validate mix
      const mix = await ctx.repositories.mix.getById(order.mixId, ctx.tenantId);
      if (!mix) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${order.mixId} not found.` });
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
            jobId: order.jobId ?? undefined,
            mixId: order.mixId,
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

  transition: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      toStatus: ticketStatusSchema,
      driverId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      // Block transitions on held tickets
      if (ticket!.heldAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ticket is on hold. Resume it before transitioning.",
        });
      }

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
        const deliveredQty = ticket!.quantityDischarged ?? ticket!.quantityYd;
        const orderTickets = await ctx.repositories.ticket.listByOrder(ticket!.orderId, ctx.tenantId);
        const totalDelivered = orderTickets.reduce((sum, t) => {
          if (t.id === ticket!.id) return sum + deliveredQty;
          if (t.status === "completed" && !hasCancelledOutcome(t) && !t.voidedAt) {
            return sum + (t.quantityDischarged ?? t.quantityYd);
          }
          return sum;
        }, 0);
        await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
          quantityDischarged: deliveredQty,
          cumulativeDelivered: totalDelivered,
        });
        await ctx.repositories.order.update(ticket!.orderId, ctx.tenantId, {
          quantityDelivered: totalDelivered,
        });
      }

      // Sync order status based on all ticket states
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);

      ctx.publish(["tickets", "trucks", "orders"]);
      return updated;
    }),

  create: dispatcherProcedure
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
      // Validate plantId FK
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
      // Validate mixId FK
      const mix = await ctx.repositories.mix.getById(input.mixId, ctx.tenantId);
      if (!mix) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${input.mixId} not found.` });
      }
      // Validate optional FKs
      if (input.driverId) {
        const driver = await ctx.repositories.worker.getById(input.driverId, ctx.tenantId);
        if (!driver) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Driver ${input.driverId} not found.` });
        }
        // Warn if driver is not scheduled today (soft validation — does not block)
        const ticketDate = new Date(input.scheduledTime).toISOString().split("T")[0];
        if (ticketDate) {
          const assignments = await ctx.repositories.scheduleAssignment.listByDate(ctx.tenantId, ticketDate);
          const driverAssignment = assignments.find((a) => a.workerId === input.driverId && !a.isOff);
          if (!driverAssignment) {
            // Log warning but don't block — dispatcher may override
          }
        }
      }
      if (input.jobId) {
        const job = await ctx.repositories.job.getById(input.jobId, ctx.tenantId);
        if (!job) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Job ${input.jobId} not found.` });
        }
      }

      // Auto-determine initial status: assigned if truck+driver set, scheduled otherwise
      // Resolve driver via chain: explicit input → schedule override → truck default driver
      let effectiveDriverId = input.driverId ?? null;
      if (input.truckId && !effectiveDriverId) {
        const ticketDate = new Date(input.scheduledTime).toISOString().split("T")[0];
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

  createBatch: dispatcherProcedure
    .input(z.object({ tickets: z.array(ticketCreateSchema).min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      // Collect unique FK IDs for batch validation
      const orderIds = new Set<string>();
      const customerIds = new Set<string>();
      const plantIds = new Set<string>();
      const truckIds = new Set<string>();
      const mixIds = new Set<string>();
      const driverIds = new Set<string>();
      const jobIds = new Set<string>();

      for (const t of input.tickets) {
        orderIds.add(t.orderId);
        customerIds.add(t.customerId);
        plantIds.add(t.plantId);
        if (t.truckId) truckIds.add(t.truckId);
        mixIds.add(t.mixId);
        if (t.driverId) driverIds.add(t.driverId);
        if (t.jobId) jobIds.add(t.jobId);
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
      for (const jid of jobIds) {
        const job = await ctx.repositories.job.getById(jid, ctx.tenantId);
        if (!job) throw new TRPCError({ code: "BAD_REQUEST", message: `Job ${jid} not found.` });
      }

      // Create all tickets
      const created = [];
      for (const t of input.tickets) {
        const id = generateId("tkt");
        const ticketNumber = String(await ctx.repositories.sequence.nextVal(ctx.tenantId, "ticket"));
        try {
          const ticket = await ctx.repositories.ticket.create(id, ctx.tenantId, ticketNumber, t);
          created.push(ticket);
        } catch (err) {
          handleUniqueConstraint(err, "A ticket with this ticket number or external ID already exists.");
        }
      }
      ctx.publish(["tickets", "orders"]);
      return created;
    }),

  update: dispatcherProcedure
    .input(z.object({ ticketId: z.string() }).merge(ticketUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { ticketId, ...data } = input;
      const protectedFields = getProtectedTicketUpdateFields(data as Record<string, unknown>);
      if (protectedFields.length > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `ticket.update cannot modify lifecycle fields (${protectedFields.join(", ")}). Use transition, cancel, markReturned, markRejected, hold/resume, void, or updateBillingStatus instead.`,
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

  cancel: dispatcherProcedure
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
        outcome: getLegacyOutcome(outcomeType, responsibility),
        outcomeAt: now,
        outcomeBy: ctx.user?.id ?? null,
        outcomeReason: input.reason,
        outcomeNotes: input.notes ?? null,
        billingStatus: deriveBillingStatus({ outcomeType, responsibility, voidedAt: null }),
        // Backfill deprecated fields for audit trail
        cancelledAt: now,
        cancelledBy: ctx.user?.id ?? null,
        cancelReason: input.reason,
      });

      // Release truck if assigned
      if (ticket!.truckId) {
        const truckRelease = getCancelTruckRelease(ticket!);
        if (truckRelease) {
          await ctx.repositories.truck.updateLiveStatus(ticket!.truckId, ctx.tenantId, truckRelease);
        }
      }

      // Sync order status (may cancel order if all tickets are now terminal)
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders", "trucks"]);
      return updated;
    }),

  // Void is a billing-clerk action — retroactively removes a ticket from billing.
  // In future, gate this behind a billing-role check instead of dispatcher.
  void: dispatcherProcedure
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
      // If voiding a completed ticket, recalculate order's quantityDelivered
      if (ticket!.status === "completed") {
        await recalcDelivered(ticket!.orderId, ctx.tenantId, ticket!.id, ctx.repositories);
      }
      // Sync order status (may complete or cancel order if all tickets are terminal)
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  hold: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      reason: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      if (ticket!.heldAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket is already on hold." });
      }
      if (ticket!.status !== "scheduled" && ticket!.status !== "assigned") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only scheduled or assigned tickets can be held." });
      }
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        heldAt: new Date(),
        ...(input.reason ? { notes: input.reason } : {}),
      });
      ctx.publish(["tickets"]);
      return updated;
    }),

  resume: dispatcherProcedure
    .input(z.object({ ticketId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      if (!ticket!.heldAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket is not on hold." });
      }
      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        heldAt: null,
      });
      ctx.publish(["tickets"]);
      return updated;
    }),

  reject: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      reason: rejectReasonSchema,
      billing: z.enum(["billable", "not_billable", "disputed"]),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      const responsibility = REJECTION_RESPONSIBILITY_BY_BILLING[input.billing];
      assertCanSetInitialOutcome(ticket!, "reject", LEGACY_REJECTABLE_TICKET_STATUSES);

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "rejected",
        responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        rejectReason: input.reason,
      });

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  markReturned: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      reason: returnReasonSchema,
      responsibility: exceptionResponsibilitySchema,
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      assertCanSetInitialOutcome(ticket!, "mark returned", RETURNABLE_TICKET_STATUSES);

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "returned",
        responsibility: input.responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        returnReason: input.reason,
      });

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  markRejected: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      reason: rejectReasonSchema,
      responsibility: exceptionResponsibilitySchema,
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      assertCanSetInitialOutcome(ticket!, "mark rejected", REJECTABLE_TICKET_STATUSES);

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "rejected",
        responsibility: input.responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        rejectReason: input.reason,
      });

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  // -- Update outcome (modify existing cancel/reject before billing locks it) --

  updateOutcome: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      outcome: ticketOutcomeSchema.nullable(),
      billing: z.enum(["billable", "not_billable", "disputed"]).optional(),
      reason: z.string().optional(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      const currentOutcomeType = getEffectiveOutcomeType(ticket!);

      // Must already have an outcome — use cancel/reject endpoints to set initial
      if (!currentOutcomeType) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ticket has no outcome. Use cancel or reject to set the initial outcome.",
        });
      }

      if (currentOutcomeType === "returned") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Legacy updateOutcome does not support returned tickets. Use markReturned or markRejected flows instead.",
        });
      }

      // Cannot modify if billing has been manually advanced
      if (isBillingLocked(ticket!.billingStatus)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot modify outcome — billing status "${ticket!.billingStatus}" is locked.`,
        });
      }

      // Cannot modify outcome on a voided ticket
      if (ticket!.voidedAt) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot modify outcome on a voided ticket." });
      }

      // Cannot un-cancel (truck was released, may be reassigned)
      if (currentOutcomeType === "cancelled" && input.outcome !== "cancelled") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot un-cancel a ticket. The truck was released and may have been reassigned.",
        });
      }

      // Clearing outcome (null) only allowed for rejections, not cancellations
      if (input.outcome === null && currentOutcomeType === "cancelled") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot clear a cancellation. The truck was released and may have been reassigned.",
        });
      }

      if (currentOutcomeType === "rejected" && input.outcome === "cancelled") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot convert a rejected ticket into a cancellation through updateOutcome.",
        });
      }

      // If new outcome is a rejection, billing is required
      if (input.outcome?.startsWith("rejected") && !input.billing) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Billing disposition is required for rejection outcomes.",
        });
      }

      const now = new Date();

      // Determine new V1 outcome fields, legacy compatibility outcome, and billing status
      let newOutcomeType: Ticket["outcomeType"] = null;
      let newResponsibility: Ticket["responsibility"] = "none";
      let newOutcome: Ticket["outcome"] = null;
      let newBillingStatus: BillingStatus;

      if (input.outcome === null) {
        // Clearing rejection — ticket returns to normal lifecycle
        newBillingStatus = ticket!.status === "completed" ? "ready_to_bill" : "unbilled";
      } else if (input.outcome === "cancelled") {
        newOutcomeType = "cancelled";
        newResponsibility = "none";
        newOutcome = getLegacyOutcome(newOutcomeType, newResponsibility);
        newBillingStatus = deriveBillingStatus({
          outcomeType: newOutcomeType,
          responsibility: newResponsibility,
          voidedAt: ticket!.voidedAt,
        });
      } else {
        newOutcomeType = "rejected";
        newResponsibility = REJECTION_RESPONSIBILITY_BY_BILLING[input.billing!];
        newOutcome = getLegacyOutcome(newOutcomeType, newResponsibility);
        newBillingStatus = deriveBillingStatus({
          outcomeType: newOutcomeType,
          responsibility: newResponsibility,
          voidedAt: ticket!.voidedAt,
        });
      }

      // Only update outcomeAt/outcomeBy when the outcome type changes, not on reason/notes-only edits
      const outcomeTypeChanged = newOutcomeType !== currentOutcomeType;

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        outcomeType: newOutcomeType,
        responsibility: newResponsibility,
        outcome: newOutcome,
        ...(outcomeTypeChanged
          ? { outcomeAt: newOutcomeType !== null ? now : null, outcomeBy: newOutcomeType !== null ? (ctx.user?.id ?? null) : null }
          : {}),
        outcomeReason: input.reason ?? ticket!.outcomeReason,
        outcomeNotes: input.notes ?? ticket!.outcomeNotes,
        billingStatus: newBillingStatus,
        // Backfill deprecated fields
        ...(newOutcomeType === null ? {
          rejectedAt: null,
          rejectReason: null,
          rejectNotes: null,
          rejectFault: null,
        } : newOutcomeType === "cancelled" ? {
          cancelledAt: ticket!.cancelledAt ?? now,
          cancelledBy: ticket!.cancelledBy ?? (ctx.user?.id ?? null),
          cancelReason: (input.reason ?? null) as Ticket["cancelReason"],
          rejectedAt: null,
          rejectReason: null,
          rejectNotes: null,
          rejectFault: null,
        } : {
          rejectedAt: ticket!.rejectedAt ?? now,
          rejectReason: (input.reason ?? null) as Ticket["rejectReason"],
          rejectNotes: input.notes ?? null,
          rejectFault: newResponsibility === "none" ? null : newResponsibility,
        }),
      });

      // Sync order status
      await syncOrderStatus(ticket!.orderId, ctx.tenantId, ctx.repositories);
      ctx.publish(["tickets", "orders"]);
      return updated;
    }),

  updateBillingStatus: dispatcherProcedure
    .input(z.object({
      ticketId: z.string(),
      billingStatus: billingStatusSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      return ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, {
        billingStatus: input.billingStatus,
      });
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
    .query(async ({ ctx, input }) => {
      // Verify ticket belongs to tenant
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      return ctx.repositories.ticket.listExtras(input.ticketId);
    }),

  addExtra: dispatcherProcedure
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
    .query(async ({ ctx, input }) => {
      // Verify ticket belongs to tenant
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      return ctx.repositories.ticket.listAdditives(input.ticketId);
    }),

  addAdditive: dispatcherProcedure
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

  removeAdditive: dispatcherProcedure
    .input(z.object({ ticketAdditiveId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const removed = await ctx.repositories.ticket.removeAdditive(input.ticketAdditiveId);
      if (!removed) throwNotFound("TicketAdditive", input.ticketAdditiveId);
      return { success: true };
    }),
});
