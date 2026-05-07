import type { Extra, Order, OrderLine, Ticket, TicketLineCreateInput } from "@dcop/types";
import {
  ticketCreateSchema,
  ticketUpdateSchema,
  ticketLineCreateSchema,
  ticketLineUpdateSchema,
  ticketExtraCreateSchema,
  ticketAdditiveCreateSchema,
  ticketStatusSchema,
  billingStatusSchema,
  returnReasonSchema,
  returnDispositionSchema,
  rejectReasonSchema,
  cancelReasonSchema,
  checkDispatchDate,
} from "@dcop/types";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { router, permissionProcedure, assertPlantInScope } from "../lib/trpc";
import type { Context } from "../context";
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
  returnDisposition?: Ticket["returnDisposition"];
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
            returnDisposition: args.returnDisposition ?? "pending",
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
  repos: {
    order: { update: Function };
    ticket: { listByOrder: Function };
    ticketLine?: { billableQtyByOrderLine: Function };
    orderLine?: { setDeliveredQtysForOrder: Function };
  },
) {
  const orderTickets = await repos.ticket.listByOrder(orderId, tenantId);
  const total = getTotalFulfilledQuantity(orderTickets);
  if (repos.ticketLine && repos.orderLine) {
    const deliveredByLineId = await repos.ticketLine.billableQtyByOrderLine(orderId, tenantId);
    await repos.orderLine.setDeliveredQtysForOrder(orderId, tenantId, deliveredByLineId);
  }
  await repos.order.update(orderId, tenantId, { quantityDelivered: total });
  return total;
}

function ticketLineShipmentPatch(data: {
  quantityBatched?: number | null;
  quantityDischarged?: number | null;
  quantityReturned?: number | null;
}) {
  const patch: {
    shippedQty?: number | null;
    dischargedQty?: number | null;
    returnedQty?: number | null;
  } = {};
  if (data.quantityBatched !== undefined) patch.shippedQty = data.quantityBatched;
  if (data.quantityDischarged !== undefined) patch.dischargedQty = data.quantityDischarged;
  if (data.quantityReturned !== undefined) patch.returnedQty = data.quantityReturned;
  return patch;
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

function selectPrimaryOrderLine(
  orderLines: OrderLine[],
  primaryOrderLineId?: string,
): OrderLine {
  const activePrimaryLines = orderLines.filter((line) => line.lineType === "primary" && line.status !== "cancelled");
  const primaryLine = primaryOrderLineId
    ? activePrimaryLines.find((line) => line.id === primaryOrderLineId)
    : activePrimaryLines[0];

  if (!primaryLine) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: primaryOrderLineId
        ? "Selected primary order line is not active on this order."
        : "Order has no primary mix line; cannot dispatch ticket.",
    });
  }

  if (!primaryOrderLineId && activePrimaryLines.length > 1) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Order has multiple primary mix lines; select primaryOrderLineId before creating a ticket.",
    });
  }

  return primaryLine;
}

function selectTicketOrderLines(orderLines: OrderLine[], primaryLine: OrderLine): OrderLine[] {
  const activeLines = orderLines.filter((line) => line.status !== "cancelled");
  const primaryCount = activeLines.filter((line) => line.lineType === "primary").length;

  return activeLines.filter((line) => {
    if (line.id === primaryLine.id) return true;
    if (line.parentOrderLineId === primaryLine.id) return true;
    if (primaryCount === 1 && line.lineType !== "primary" && !line.parentOrderLineId) return true;
    if (line.lineType === "extra" && !line.parentOrderLineId) return true;
    return false;
  });
}

function plannedQtyForTicketLine(order: Order, line: OrderLine, ticketQty: number): number | null {
  if (line.lineType === "primary") return ticketQty;
  if (line.lineType === "additive" && line.unit === order.quantityUnit) return ticketQty;
  if (line.lineType === "extra" && ["load", "each"].includes(line.unit)) return 1;
  return line.orderQty ?? null;
}

function projectLineTypeForTicketLine(lineType: "primary" | "additive" | "extra") {
  return lineType === "primary" ? "mix" : lineType;
}

async function getTicketLineSnapshot(
  ctx: Context,
  line: Pick<OrderLine, "lineType" | "productId">,
): Promise<{ code: string | null; name: string | null }> {
  if (line.lineType === "primary") {
    const mix = await ctx.repositories.mix.getById(line.productId, ctx.tenantId);
    return { code: mix?.code ?? null, name: mix?.name ?? null };
  }
  if (line.lineType === "additive") {
    const additive = await ctx.repositories.additive.getById(line.productId, ctx.tenantId);
    return { code: additive?.code ?? null, name: additive?.name ?? null };
  }

  const extra = await ctx.repositories.extra.getById(line.productId, ctx.tenantId);
  return { code: extra?.code ?? null, name: extra?.name ?? null };
}

function localScheduleParts(value: Date, timezone: string): { day: number; hour: number } {
  const dayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: timezone,
  }).format(value);
  const hourLabel = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: timezone,
  }).format(value);
  return {
    day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(dayLabel),
    hour: Number(hourLabel),
  };
}

function isScheduleExtraActive(extra: Extra, scheduledTime: Date, timezone: string): boolean {
  const { day, hour } = localScheduleParts(scheduledTime, timezone);
  if (extra.appliesOnDays?.length && !extra.appliesOnDays.includes(day)) return false;
  if (extra.appliesAfterHour != null && extra.appliesBeforeHour != null) {
    if (extra.appliesAfterHour <= extra.appliesBeforeHour) {
      return hour >= extra.appliesAfterHour && hour < extra.appliesBeforeHour;
    }
    return hour >= extra.appliesAfterHour || hour < extra.appliesBeforeHour;
  }
  if (extra.appliesAfterHour != null && hour < extra.appliesAfterHour) return false;
  if (extra.appliesBeforeHour != null && hour >= extra.appliesBeforeHour) return false;
  return true;
}

function isQuantityExtraActive(extra: Extra, ticketQuantity: number): boolean {
  if (extra.calcThreshold == null) return false;
  if (extra.calcMethod === "per_yd_under") return ticketQuantity < extra.calcThreshold;
  return ticketQuantity <= extra.calcThreshold;
}

function autoExtraQuantityAndAmount(
  extra: Extra,
  args: { ticketQuantity: number; quantityUnit: string },
): { quantity: number; unit: string; amount: number } | null {
  switch (extra.calcMethod) {
    case "flat":
      return { quantity: 1, unit: "each", amount: extra.calcRate };
    case "per_yd": {
      const quantity = args.ticketQuantity;
      return { quantity, unit: args.quantityUnit, amount: quantity * extra.calcRate };
    }
    case "per_yd_under": {
      if (extra.calcThreshold == null) return null;
      const quantity = Math.max(0, extra.calcThreshold - args.ticketQuantity);
      return quantity > 0
        ? { quantity, unit: args.quantityUnit, amount: quantity * extra.calcRate }
        : null;
    }
    default:
      return null;
  }
}

function autoDurationExtraQuantityAndAmount(
  extra: Extra,
  waitTimeMin: number | null | undefined,
): { quantity: number; unit: string; amount: number } | null {
  const threshold = extra.calcThreshold ?? 0;
  const chargeableMinutes = Math.max(0, (waitTimeMin ?? 0) - threshold);
  if (chargeableMinutes <= 0) return null;

  if (extra.calcMethod === "flat") {
    return { quantity: 1, unit: "each", amount: extra.calcRate };
  }
  if (extra.calcMethod === "per_minute") {
    return { quantity: chargeableMinutes, unit: "min", amount: chargeableMinutes * extra.calcRate };
  }
  return null;
}

async function buildAutoAppliedExtraLineEntries(
  ctx: Context,
  args: {
    selectedLines: OrderLine[];
    ticketQuantity: number;
    quantityUnit: string;
    scheduledTime: Date;
    tenantTimezone: string;
  },
): Promise<{ id: string; input: TicketLineCreateInput }[]> {
  const selectedExtraProductIds = new Set(
    args.selectedLines
      .filter((line) => line.lineType === "extra")
      .map((line) => line.productId),
  );
  const extras = await ctx.repositories.extra.listByTenant(ctx.tenantId);
  const entries: { id: string; input: TicketLineCreateInput }[] = [];

  for (const extra of extras) {
    if (extra.status !== "active") continue;
    if (extra.trigger !== "auto_quantity" && extra.trigger !== "auto_schedule") continue;
    if (selectedExtraProductIds.has(extra.id)) continue;
    if (extra.trigger === "auto_quantity" && !isQuantityExtraActive(extra, args.ticketQuantity)) continue;
    if (extra.trigger === "auto_schedule" && !isScheduleExtraActive(extra, args.scheduledTime, args.tenantTimezone)) continue;

    const calculated = autoExtraQuantityAndAmount(extra, {
      ticketQuantity: args.ticketQuantity,
      quantityUnit: args.quantityUnit,
    });
    if (!calculated || calculated.amount <= 0) continue;

    entries.push({
      id: generateId("tln"),
      input: {
        lineType: "extra",
        orderLineId: null,
        projectLineId: null,
        productId: extra.id,
        productCodeSnapshot: extra.code,
        productNameSnapshot: extra.name,
        plannedQty: calculated.quantity,
        shippedQty: null,
        dischargedQty: null,
        returnedQty: null,
        billableQty: calculated.quantity,
        unit: calculated.unit,
        unitPrice: extra.calcRate,
        amount: calculated.amount,
        source: "auto_applied",
        waived: false,
        notes: "Auto-applied extra",
      },
    });
  }

  return entries;
}

async function syncAutoDurationExtraLines(
  ctx: Context,
  ticket: Pick<Ticket, "id">,
  waitTimeMin: number | null | undefined,
) {
  const [extras, existingLines] = await Promise.all([
    ctx.repositories.extra.listByTenant(ctx.tenantId),
    ctx.repositories.ticketLine.listByTicket(ticket.id, ctx.tenantId),
  ]);

  for (const extra of extras) {
    if (extra.status !== "active" || extra.trigger !== "auto_duration") continue;

    const sameProductLines = existingLines.filter((line) => line.productId === extra.id);
    const existingAutoLine = sameProductLines.find((line) => line.source === "auto_applied");
    if (!existingAutoLine && sameProductLines.length > 0) continue;

    const calculated = autoDurationExtraQuantityAndAmount(extra, waitTimeMin);
    if (!calculated) {
      if (existingAutoLine) {
        await ctx.repositories.ticketLine.update(existingAutoLine.id, ctx.tenantId, {
          plannedQty: 0,
          billableQty: 0,
          amount: 0,
          notes: "Auto-applied duration extra below threshold",
        });
      }
      continue;
    }

    if (existingAutoLine) {
      await ctx.repositories.ticketLine.update(existingAutoLine.id, ctx.tenantId, {
        plannedQty: calculated.quantity,
        billableQty: calculated.quantity,
        unitPrice: extra.calcRate,
        amount: calculated.amount,
        notes: "Auto-applied duration extra",
      });
      continue;
    }

    await ctx.repositories.ticketLine.create(generateId("tln"), ticket.id, ctx.tenantId, {
      lineType: "extra",
      orderLineId: null,
      projectLineId: null,
      productId: extra.id,
      productCodeSnapshot: extra.code,
      productNameSnapshot: extra.name,
      plannedQty: calculated.quantity,
      shippedQty: null,
      dischargedQty: null,
      returnedQty: null,
      billableQty: calculated.quantity,
      unit: calculated.unit,
      unitPrice: extra.calcRate,
      amount: calculated.amount,
      source: "auto_applied",
      waived: false,
      notes: "Auto-applied duration extra",
    });
  }
}

async function buildTicketLineEntries(
  ctx: Context,
  args: {
    order: Order;
    orderLines: OrderLine[];
    primaryLine: OrderLine;
    ticketQuantity: number;
    quantityUnit: string;
    scheduledTime: Date;
    tenantTimezone: string;
  },
): Promise<{ id: string; input: TicketLineCreateInput }[]> {
  const selectedLines = selectTicketOrderLines(args.orderLines, args.primaryLine);
  const entries: { id: string; input: TicketLineCreateInput }[] = [];

  for (const line of selectedLines) {
    const snapshot = await getTicketLineSnapshot(ctx, line);
    const plannedQty = plannedQtyForTicketLine(args.order, line, args.ticketQuantity);

    entries.push({
      id: generateId("tln"),
      input: {
        lineType: line.lineType,
        orderLineId: line.id,
        projectLineId: line.projectLineId,
        productId: line.productId,
        productCodeSnapshot: snapshot.code,
        productNameSnapshot: snapshot.name,
        plannedQty,
        shippedQty: null,
        dischargedQty: null,
        returnedQty: null,
        billableQty: null,
        unit: line.lineType === "primary" ? args.quantityUnit : line.unit,
        unitPrice: line.unitPrice,
        amount: null,
        source: "order_line",
        waived: false,
        notes: line.notes,
      },
    });
  }

  entries.push(...await buildAutoAppliedExtraLineEntries(ctx, {
    selectedLines,
    ticketQuantity: args.ticketQuantity,
    quantityUnit: args.quantityUnit,
    scheduledTime: args.scheduledTime,
    tenantTimezone: args.tenantTimezone,
  }));

  return entries;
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

  listLines: permissionProcedure("dispatch", "read")
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);
      return ctx.repositories.ticketLine.listByTicket(input.ticketId, ctx.tenantId);
    }),

  listLinesByTicketIds: permissionProcedure("dispatch", "read")
    .input(z.object({ ticketIds: z.array(z.string()) }))
    .query(({ ctx, input }) =>
      ctx.repositories.ticketLine.listByTicketIds(input.ticketIds, ctx.tenantId)),

  addLine: permissionProcedure("dispatch", "write")
    .input(z.object({ ticketId: z.string(), line: ticketLineCreateSchema }))
    .mutation(async ({ ctx, input }) => {
      const ticket = await ctx.repositories.ticket.getById(input.ticketId, ctx.tenantId);
      if (!ticket) throwNotFound("Ticket", input.ticketId);

      if (input.line.lineType === "primary") {
        const existing = await ctx.repositories.ticketLine.listByTicket(input.ticketId, ctx.tenantId);
        if (existing.some((line) => line.lineType === "primary")) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "V1 tickets support only one primary line." });
        }
      }

      if (input.line.orderLineId) {
        const orderLine = await ctx.repositories.orderLine.getById(input.line.orderLineId, ctx.tenantId);
        if (!orderLine || orderLine.orderId !== ticket.orderId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Order line does not belong to this ticket's order." });
        }
        if (orderLine.lineType !== input.line.lineType || orderLine.productId !== input.line.productId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket line product must match its order line." });
        }
        if (
          orderLine.projectLineId &&
          input.line.projectLineId &&
          input.line.projectLineId !== orderLine.projectLineId
        ) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket line project lineage must match its order line." });
        }
      }

      if (input.line.projectLineId) {
        const projectLine = await ctx.repositories.projectLine.getById(input.line.projectLineId, ctx.tenantId);
        if (!projectLine) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Project line not found." });
        }
        if (ticket.projectId && projectLine.projectId !== ticket.projectId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Project line does not belong to this ticket's project." });
        }
        if (
          projectLine.lineType !== projectLineTypeForTicketLine(input.line.lineType) ||
          projectLine.productId !== input.line.productId
        ) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Ticket line product must match its project line." });
        }
      }

      if (input.line.lineType === "primary") {
        const mix = await ctx.repositories.mix.getById(input.line.productId, ctx.tenantId);
        if (!mix) throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${input.line.productId} not found.` });
      } else if (input.line.lineType === "additive") {
        const additive = await ctx.repositories.additive.getById(input.line.productId, ctx.tenantId);
        if (!additive) throw new TRPCError({ code: "BAD_REQUEST", message: `Additive ${input.line.productId} not found.` });
      } else {
        const extra = await ctx.repositories.extra.getById(input.line.productId, ctx.tenantId);
        if (!extra) throw new TRPCError({ code: "BAD_REQUEST", message: `Extra ${input.line.productId} not found.` });
      }

      const line = await ctx.repositories.ticketLine.create(
        generateId("tln"),
        input.ticketId,
        ctx.tenantId,
        input.line,
      );
      if (line.orderLineId && line.billableQty != null) {
        await recalcDelivered(ticket.orderId, ctx.tenantId, ctx.repositories);
      }
      ctx.publish(["tickets"]);
      return line;
    }),

  updateLine: permissionProcedure("dispatch", "write")
    .input(z.object({ lineId: z.string(), changes: ticketLineUpdateSchema }))
    .mutation(async ({ ctx, input }) => {
      const line = await ctx.repositories.ticketLine.update(input.lineId, ctx.tenantId, input.changes);
      if (!line) throwNotFound("TicketLine", input.lineId);

      let ticket: Ticket | null = null;
      if (line.lineType === "primary") {
        const ticketPatch: Record<string, unknown> = {};
        if (input.changes.shippedQty !== undefined) ticketPatch.quantityBatched = input.changes.shippedQty;
        if (input.changes.dischargedQty !== undefined) ticketPatch.quantityDischarged = input.changes.dischargedQty;
        if (input.changes.returnedQty !== undefined) ticketPatch.quantityReturned = input.changes.returnedQty;
        if (input.changes.billableQty !== undefined) ticketPatch.fulfilledQuantityYd = input.changes.billableQty;
        if (Object.keys(ticketPatch).length > 0) {
          ticket = await ctx.repositories.ticket.getById(line.ticketId, ctx.tenantId);
          if (ticket) await ctx.repositories.ticket.update(line.ticketId, ctx.tenantId, ticketPatch);
        }
      }

      if (line.orderLineId && input.changes.billableQty !== undefined) {
        ticket ??= await ctx.repositories.ticket.getById(line.ticketId, ctx.tenantId);
        if (ticket) await recalcDelivered(ticket.orderId, ctx.tenantId, ctx.repositories);
      }
      ctx.publish(["tickets"]);
      return line;
    }),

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
        primaryOrderLineId: z.string().min(1).optional(),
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

      const orderLines = await ctx.repositories.orderLine.listByOrder(order.id, ctx.tenantId);
      const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
      const tenantTimezone = tenant?.timezone ?? "UTC";

      // Create all tickets as scheduled (no truck, no driver)
      const created = [];
      for (const load of input.loads) {
        const primaryLine = selectPrimaryOrderLine(orderLines, load.primaryOrderLineId);
        const mix = await ctx.repositories.mix.getById(primaryLine.productId, ctx.tenantId);
        if (!mix) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${primaryLine.productId} not found.` });
        }
        const id = generateId("tkt");
        const ticketNumber = String(await ctx.repositories.sequence.nextVal(ctx.tenantId, "ticket"));
        const lineEntries = await buildTicketLineEntries(ctx, {
          order,
          orderLines,
          primaryLine,
          ticketQuantity: load.quantityYd,
          quantityUnit: order.quantityUnit,
          scheduledTime: load.scheduledTime,
          tenantTimezone,
        });
        try {
          const { ticket } = await ctx.repositories.ticket.createWithLines(id, ctx.tenantId, ticketNumber, {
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
          }, lineEntries);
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

      if (input.toStatus === "completed") {
        const deliveredQty = updateData.fulfilledQuantityYd as number;
        await ctx.repositories.ticketLine.updatePrimaryQuantities(input.ticketId, ctx.tenantId, {
          dischargedQty: deliveredQty,
          billableQty: deliveredQty,
        });
      }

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
      const orderLines = await ctx.repositories.orderLine.listByOrder(input.orderId, ctx.tenantId);
      const primaryLine = input.mixId && !input.primaryOrderLineId
        ? selectPrimaryOrderLine(
            orderLines.filter((line) => line.lineType !== "primary" || line.productId === input.mixId),
          )
        : selectPrimaryOrderLine(orderLines, input.primaryOrderLineId);
      const mixId = primaryLine.productId;
      if (input.mixId && input.mixId !== mixId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "mixId must match the selected primary order line.",
        });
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
      const lineEntries = await buildTicketLineEntries(ctx, {
        order,
        orderLines,
        primaryLine,
        ticketQuantity: input.quantityYd,
        quantityUnit: input.quantityUnit ?? order.quantityUnit,
        scheduledTime: input.scheduledTime,
        tenantTimezone,
      });
      try {
        let { ticket: created } = await ctx.repositories.ticket.createWithLines(id, ctx.tenantId, ticketNumber, {
          ...input,
          mixId,
          driverId: effectiveDriverId,
          status: initialStatus,
        }, lineEntries);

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
      const ordersById = new Map<string, Order>();
      for (const oid of orderIds) {
        const order = await ctx.repositories.order.getById(oid, ctx.tenantId);
        if (!order) throw new TRPCError({ code: "BAD_REQUEST", message: `Order ${oid} not found.` });
        ordersById.set(oid, order);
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

      // Create all tickets — derive product lines from each order's primary order_line.
      const tenant = await ctx.repositories.tenant.getById(ctx.tenantId);
      const tenantTimezone = tenant?.timezone ?? "UTC";
      const orderLinesByOrder = new Map<string, OrderLine[]>();
      const primaryLineByOrder = new Map<string, OrderLine>();
      for (const oid of orderIds) {
        const lines = await ctx.repositories.orderLine.listByOrder(oid, ctx.tenantId);
        orderLinesByOrder.set(oid, lines);
        const firstTicketForOrder = input.tickets.find((ticket) => ticket.orderId === oid);
        const primary = firstTicketForOrder?.mixId && !firstTicketForOrder.primaryOrderLineId
          ? selectPrimaryOrderLine(lines.filter((line) => line.lineType !== "primary" || line.productId === firstTicketForOrder.mixId))
          : selectPrimaryOrderLine(lines, firstTicketForOrder?.primaryOrderLineId);
        const mix = await ctx.repositories.mix.getById(primary.productId, ctx.tenantId);
        if (!mix) throw new TRPCError({ code: "BAD_REQUEST", message: `Mix ${primary.productId} not found.` });
        primaryLineByOrder.set(oid, primary);
      }
      const created = [];
      for (const t of input.tickets) {
        const order = ordersById.get(t.orderId);
        const orderLines = orderLinesByOrder.get(t.orderId);
        const primaryLine = t.primaryOrderLineId
          ? selectPrimaryOrderLine(orderLines ?? [], t.primaryOrderLineId)
          : primaryLineByOrder.get(t.orderId);
        if (!order || !orderLines || !primaryLine) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Order ${t.orderId} has no primary mix line; cannot dispatch ticket.`,
          });
        }
        const resolvedMixId = primaryLine.productId;
        if (t.mixId && t.mixId !== resolvedMixId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Ticket mixId must match the selected primary order line for order ${t.orderId}.`,
          });
        }
        const lineEntries = await buildTicketLineEntries(ctx, {
          order,
          orderLines,
          primaryLine,
          ticketQuantity: t.quantityYd,
          quantityUnit: t.quantityUnit ?? order.quantityUnit,
          scheduledTime: t.scheduledTime,
          tenantTimezone,
        });
        const id = generateId("tkt");
        const ticketNumber = String(await ctx.repositories.sequence.nextVal(ctx.tenantId, "ticket"));
        try {
          const { ticket } = await ctx.repositories.ticket.createWithLines(id, ctx.tenantId, ticketNumber, {
            ...t,
            mixId: resolvedMixId,
          }, lineEntries);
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
        const primaryLinePatch = ticketLineShipmentPatch(data);
        if (Object.keys(primaryLinePatch).length > 0) {
          await ctx.repositories.ticketLine.updatePrimaryQuantities(ticketId, ctx.tenantId, primaryLinePatch);
        }
        if (data.waitTimeMin !== undefined) {
          await syncAutoDurationExtraLines(ctx, updated, data.waitTimeMin);
        }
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
      await ctx.repositories.ticketLine.updatePrimaryQuantities(input.ticketId, ctx.tenantId, {
        billableQty: 0,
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
      returnDisposition: returnDispositionSchema.default("pending"),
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
      const returnedMaterialQty = Math.max(0, ticket!.quantityYd - fulfilledQuantityYd);

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "returned",
        responsibility: input.responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        returnReason: input.reason,
        returnDisposition: input.returnDisposition,
        fulfilledQuantityYd,
      });
      const returnedUpdateData = { ...updateData, quantityReturned: returnedMaterialQty };

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, returnedUpdateData);
      await ctx.repositories.ticketLine.updatePrimaryQuantities(input.ticketId, ctx.tenantId, {
        returnedQty: returnedMaterialQty,
        billableQty: fulfilledQuantityYd,
      });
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
      const rejectedReturnedQty = Math.max(0, getMaxExceptionFulfilledQuantity(ticket!) - input.fulfilledQuantityYd);

      const { updateData } = buildExceptionOutcomeUpdate({
        outcomeType: "rejected",
        responsibility: input.responsibility,
        reason: input.reason,
        notes: input.notes,
        actorId: ctx.user?.id ?? null,
        fulfilledQuantityYd: input.fulfilledQuantityYd,
      });

      const updated = await ctx.repositories.ticket.update(input.ticketId, ctx.tenantId, updateData);
      await ctx.repositories.ticketLine.updatePrimaryQuantities(input.ticketId, ctx.tenantId, {
        returnedQty: rejectedReturnedQty,
        billableQty: input.fulfilledQuantityYd,
      });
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
