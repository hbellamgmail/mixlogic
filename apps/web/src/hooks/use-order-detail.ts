import type {
  Additive, Customer, Extra, Mix, Order, OrderDetailViewModel, OrderLine, OrderLineViewModel, OrderUpdateInput,
  Plant, Project, Ticket, TicketCreateInput, TicketLine, TicketLineViewModel, TicketListViewModel, Truck, UiTone, Worker,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatAddress, formatLastUpdate, formatTime } from "@/lib/format";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { formatTicketLoadLabel, getEffectiveOutcomeType, getEffectiveResponsibility } from "@/lib/ticket-utils";

/* ------------------------------------------------------------------ */
/*  Label maps                                                         */
/* ------------------------------------------------------------------ */

const orderStatusToneMap: Record<string, UiTone> = {
  draft: "neutral", scheduled: "info",
  in_progress: "info", completed: "success", invoiced: "neutral",
  cancelled: "danger",
};

const priorityToneMap: Record<string, UiTone> = {
  normal: "neutral", rush: "warning", hot_load: "danger",
};

const pourTypeLabels: Record<string, string> = {
  flatwork: "Flatwork", structural: "Structural", foundation: "Foundation",
  walls: "Walls", paving: "Paving", grout: "Grout", other: "Other",
};

const placementMethodLabels: Record<string, string> = {
  direct: "Direct", boom_pump: "Boom Pump", line_pump: "Line Pump",
  conveyor: "Conveyor", bucket: "Bucket", other: "Other",
};

const ticketStatusToneMap: Record<string, UiTone> = {
  scheduled: "neutral",
  assigned: "info", batching: "info", loaded: "info",
  in_transit: "info", at_site: "success", pouring: "success",
  washing: "success", returning: "info", at_plant: "info",
  completed: "success", cancelled: "danger",
};

const billingStatusToneMap: Record<string, UiTone> = {
  unbilled: "neutral", ready_to_bill: "info", billed: "success",
  partially_billed: "warning", credit_issued: "info",
  not_billable: "neutral", write_off: "danger",
  review_required: "warning",
};

type TicketStatusPhase = "pre_dispatch" | "at_plant" | "in_transit" | "on_site" | "returning" | "terminal";

const statusPhaseMap: Record<string, TicketStatusPhase> = {
  scheduled: "pre_dispatch",
  assigned: "at_plant", batching: "at_plant", loaded: "at_plant",
  in_transit: "in_transit",
  at_site: "on_site", pouring: "on_site", washing: "on_site",
  returning: "returning", at_plant: "returning",
  completed: "terminal", cancelled: "terminal",
};

function productLabelForOrderLine(
  line: OrderLine,
  mixLookup: Map<string, Mix>,
  additiveLookup: Map<string, Additive>,
  extraLookup: Map<string, Extra>,
): string {
  if (line.lineType === "primary") {
    const mix = mixLookup.get(line.productId);
    return mix ? `${mix.code} \u2014 ${mix.name}` : line.productId;
  }
  if (line.lineType === "additive") {
    return additiveLookup.get(line.productId)?.name ?? line.productId;
  }
  return extraLookup.get(line.productId)?.name ?? line.productId;
}

function productLabelForTicketLine(
  line: TicketLine,
  mixLookup: Map<string, Mix>,
  additiveLookup: Map<string, Additive>,
  extraLookup: Map<string, Extra>,
): string {
  if (line.productCodeSnapshot && line.productNameSnapshot) {
    return `${line.productCodeSnapshot} \u2014 ${line.productNameSnapshot}`;
  }
  if (line.productNameSnapshot) return line.productNameSnapshot;
  if (line.productCodeSnapshot) return line.productCodeSnapshot;
  if (line.lineType === "primary") {
    const mix = mixLookup.get(line.productId);
    return mix ? `${mix.code} \u2014 ${mix.name}` : line.productId;
  }
  if (line.lineType === "additive") {
    return additiveLookup.get(line.productId)?.name ?? line.productId;
  }
  return extraLookup.get(line.productId)?.name ?? line.productId;
}

/* ------------------------------------------------------------------ */
/*  Mappers                                                            */
/* ------------------------------------------------------------------ */

function mapOrderDetail(
  order: Order,
  orderLines: OrderLine[],
  customerLookup: Map<string, Customer>,
  projectLookup: Map<string, Project>,
  mixLookup: Map<string, Mix>,
  additiveLookup: Map<string, Additive>,
  extraLookup: Map<string, Extra>,
  plantLookup: Map<string, Plant>,
  ticketCount: number,
  timezone?: string | null,
): OrderDetailViewModel {
  const customer = customerLookup.get(order.customerId);
  const project = projectLookup.get(order.projectId);
  const plant = plantLookup.get(order.plantId);

  const primaryLines = orderLines.filter((l) => l.lineType === "primary" && l.status !== "cancelled");
  const primaryLine = primaryLines[0];
  const primaryMixNames = primaryLines.map((line) =>
    productLabelForOrderLine(line, mixLookup, additiveLookup, extraLookup),
  );
  const additiveLines = orderLines.filter((l) => l.lineType === "additive" && l.status !== "cancelled");
  const extraLines = orderLines.filter((l) => l.lineType === "extra" && l.status !== "cancelled");

  const lineLabelById = new Map<string, string>();
  for (const line of orderLines) {
    lineLabelById.set(line.id, productLabelForOrderLine(line, mixLookup, additiveLookup, extraLookup));
  }

  const lines: OrderLineViewModel[] = orderLines.map((l) => ({
    id: l.id,
    lineNo: l.lineNo,
    lineType: l.lineType,
    productId: l.productId,
    productLabel: lineLabelById.get(l.id) ?? l.productId,
    projectLineId: l.projectLineId,
    parentOrderLineId: l.parentOrderLineId,
    parentProductLabel: l.parentOrderLineId ? (lineLabelById.get(l.parentOrderLineId) ?? null) : null,
    orderQty: l.orderQty,
    unit: l.unit,
    unitPrice: l.unitPrice,
    lineTotal: (l.orderQty ?? 0) * l.unitPrice,
    deliveredQty: l.deliveredQty,
    remainingQty: l.orderQty == null ? null : Math.max(0, l.orderQty - l.deliveredQty),
    status: l.status,
    notes: l.notes,
  }));

  const fillPct = order.quantityOrdered > 0
    ? Math.round((order.quantityDelivered / order.quantityOrdered) * 100)
    : 0;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    externalId: order.externalId,
    businessLine: order.businessLine,
    orderType: order.orderType,
    status: order.status,
    statusTone: orderStatusToneMap[order.status] ?? "neutral",
    priority: order.priority,
    priorityTone: priorityToneMap[order.priority] ?? "neutral",
    customerId: order.customerId,
    customerName: customer?.name ?? "Unknown",
    projectId: order.projectId,
    projectCode: project?.code ?? null,
    projectName: project?.name ?? null,
    plantId: order.plantId,
    plantName: plant?.name ?? null,
    primaryMixId: primaryLine?.productId ?? null,
    primaryMixName: primaryMixNames.length > 0 ? primaryMixNames.join(", ") : null,
    additiveIds: additiveLines.map((l) => l.productId),
    additiveNames: additiveLines.map((l) => additiveLookup.get(l.productId)?.name ?? l.productId),
    extraIds: extraLines.map((l) => l.productId),
    extraNames: extraLines.map((l) => extraLookup.get(l.productId)?.name ?? l.productId),
    lines,
    quantityOrdered: order.quantityOrdered,
    quantityDelivered: order.quantityDelivered,
    quantityUnit: order.quantityUnit,
    fillPct,
    fillPctLabel: `${fillPct}%`,
    loadSize: order.loadSize,
    loadSpacingMin: order.loadSpacingMin,
    pourType: order.pourType,
    pourTypeLabel: order.pourType ? (pourTypeLabels[order.pourType] ?? order.pourType) : null,
    placementMethod: order.placementMethod,
    placementMethodLabel: order.placementMethod
      ? (placementMethodLabels[order.placementMethod] ?? order.placementMethod) : null,
    deliveryDate: order.deliveryDate,
    requestedTime: order.requestedTime,
    requestedTimeLabel: formatTime(order.requestedTime, timezone),
    siteContactName: order.siteContactName,
    siteContactPhone: order.siteContactPhone,
    poNumber: order.poNumber,
    quoteId: order.quoteId,
    specialInstructions: order.specialInstructions,
    createdBy: order.createdBy,
    copilotConfidence: order.copilotConfidence,
    copilotReasoning: order.copilotReasoning,
    notes: order.notes,
    ticketCount,
    lastUpdateLabel: formatLastUpdate(order.updatedAt),
    cancelledAt: order.cancelledAt,
    cancelReason: order.cancelReason,
    holdReason: order.holdReason,
    releasedAt: order.releasedAt,
    heldAt: order.heldAt,
    salesRepId: order.salesRepId,
    createdByUserId: order.createdByUserId,
    metadata: order.metadata,
    siteAddressLabel: project ? formatAddress(project.siteAddress) : null,
    accessNotes: project?.accessNotes ?? null,
    maxTruckSize: project?.maxTruckSize ?? null,
    travelTimeMin: project?.travelTimeMin ?? null,
    dispatchSiteContactName: order.siteContactName ?? project?.siteContactName ?? null,
    dispatchSiteContactPhone: order.siteContactPhone ?? project?.siteContactPhone ?? null,
    dispatchPourTypeLabel: order.pourType
      ? (pourTypeLabels[order.pourType] ?? order.pourType)
      : project?.pourType
        ? (pourTypeLabels[project.pourType] ?? project.pourType)
        : null,
    dispatchPlacementMethodLabel: order.placementMethod
      ? (placementMethodLabels[order.placementMethod] ?? order.placementMethod)
      : project?.placementMethod
        ? (placementMethodLabels[project.placementMethod] ?? project.placementMethod)
        : null,
  };
}

function mapTicketLineForOrder(
  line: TicketLine,
  mixLookup: Map<string, Mix>,
  additiveLookup: Map<string, Additive>,
  extraLookup: Map<string, Extra>,
): TicketLineViewModel {
  return {
    id: line.id,
    ticketId: line.ticketId,
    lineNo: line.lineNo,
    lineType: line.lineType,
    orderLineId: line.orderLineId,
    projectLineId: line.projectLineId,
    productId: line.productId,
    productLabel: productLabelForTicketLine(line, mixLookup, additiveLookup, extraLookup),
    plannedQty: line.plannedQty,
    shippedQty: line.shippedQty,
    dischargedQty: line.dischargedQty,
    returnedQty: line.returnedQty,
    billableQty: line.billableQty,
    unit: line.unit,
    unitPrice: line.unitPrice,
    amount: line.amount,
    source: line.source,
    waived: line.waived,
    notes: line.notes,
  };
}

function mapTicketForOrder(
  ticket: Ticket,
  orderLookup: Map<string, Order>,
  customerLookup: Map<string, Customer>,
  projectLookup: Map<string, Project>,
  plantLookup: Map<string, Plant>,
  truckLookup: Map<string, Truck>,
  driverLookup: Map<string, Worker>,
  mixLookup: Map<string, Mix>,
  timezone?: string | null,
): TicketListViewModel {
  const order = orderLookup.get(ticket.orderId);
  const customer = customerLookup.get(ticket.customerId);
  const project = ticket.projectId ? projectLookup.get(ticket.projectId) : null;
  const plant = plantLookup.get(ticket.plantId);
  const truck = ticket.truckId ? truckLookup.get(ticket.truckId) : null;
  const driver = ticket.driverId ? driverLookup.get(ticket.driverId) : null;
  const mix = mixLookup.get(ticket.mixId);

  const loadLabel = formatTicketLoadLabel(ticket.loadNumber, ticket.totalLoads);

  let cycleTimeMin: number | null = null;
  if (ticket.batchStartTime && ticket.returnPlantTime) {
    cycleTimeMin = Math.round(
      (new Date(ticket.returnPlantTime).getTime() - new Date(ticket.batchStartTime).getTime()) / 60_000,
    );
  }

  const outcomeType = getEffectiveOutcomeType(ticket);
  const responsibility = getEffectiveResponsibility(ticket);

  return {
    id: ticket.id,
    ticketNumber: ticket.ticketNumber,
    externalId: ticket.externalId,
    status: ticket.status,
    statusTone: ticketStatusToneMap[ticket.status] ?? "neutral",
    statusPhase: outcomeType === "cancelled" ? "terminal" : (statusPhaseMap[ticket.status] ?? "terminal"),
    billingStatus: ticket.billingStatus,
    billingStatusTone: billingStatusToneMap[ticket.billingStatus] ?? "neutral",
    voidedAt: ticket.voidedAt,
    outcomeType,
    responsibility,
    orderId: ticket.orderId,
    orderNumber: order?.orderNumber ?? "\u2014",
    customerId: ticket.customerId,
    customerName: customer?.name ?? "Unknown",
    projectId: ticket.projectId,
    projectCode: project?.code ?? null,
    plantId: ticket.plantId,
    plantName: plant?.name ?? "Unknown",
    truckId: ticket.truckId,
    truckNumber: truck?.truckNumber ?? null,
    driverId: ticket.driverId,
    driverName: driver ? `${driver.firstName} ${driver.lastName}` : null,
    mixId: ticket.mixId,
    mixName: mix ? `${mix.code} — ${mix.name}` : "Unknown",
    loadNumber: ticket.loadNumber,
    totalLoads: ticket.totalLoads,
    loadLabel,
    quantityYd: ticket.quantityYd,
    quantityBatched: ticket.quantityBatched,
    quantityDischarged: ticket.quantityDischarged,
    quantityReturned: ticket.quantityReturned,
    fulfilledQuantityYd: ticket.fulfilledQuantityYd,
    quantityUnit: ticket.quantityUnit,
    scheduledTime: ticket.scheduledTime,
    scheduledTimeLabel: formatTime(ticket.scheduledTime, timezone),
    cycleTimeMin,
    cycleTimeLabel: cycleTimeMin != null ? `${cycleTimeMin} min` : "\u2014",
    isShortLoad: ticket.isShortLoad,
    isOvertime: ticket.isOvertime,
    dischargeTimeExceeded: ticket.dischargeTimeExceeded,
    createdBy: ticket.createdBy,
    copilotConfidence: ticket.copilotConfidence,
    lastUpdateLabel: formatLastUpdate(ticket.updatedAt),
  };
}

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

export function useOrderDetail(orderId: string) {
  const utils = trpc.useUtils();

  // Tenant timezone for display formatting
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  const orderQuery = trpc.order.getById.useQuery({ orderId }, { enabled: !!orderId });
  const orderLinesQuery = trpc.order.listLines.useQuery({ orderId }, { enabled: !!orderId });
  const ticketsQuery = trpc.ticket.listByOrder.useQuery({ orderId }, { enabled: !!orderId });
  const ticketIds = (ticketsQuery.data ?? []).map((ticket) => ticket.id);
  const ticketLinesQuery = trpc.ticket.listLinesByTicketIds.useQuery(
    { ticketIds },
    { enabled: ticketIds.length > 0 },
  );
  const customersQuery = trpc.customer.list.useQuery();
  const projectsQuery = trpc.project.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();
  const additivesQuery = trpc.additive.list.useQuery();
  const extrasQuery = trpc.extra.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();
  const trucksQuery = trpc.truck.list.useQuery();
  const workersQuery = trpc.worker.list.useQuery();

  const updateMut = trpc.order.update.useMutation({
    onSuccess: () => {
      utils.order.getById.invalidate({ orderId });
      utils.order.list.invalidate();
    },
  });
  const cancelMut = trpc.order.cancel.useMutation({
    onSuccess: () => {
      utils.order.getById.invalidate({ orderId });
      utils.order.list.invalidate();
    },
  });
  const holdMut = trpc.order.hold.useMutation({
    onSuccess: () => {
      utils.order.getById.invalidate({ orderId });
      utils.order.list.invalidate();
    },
  });
  const resumeMut = trpc.order.resume.useMutation({
    onSuccess: () => {
      utils.order.getById.invalidate({ orderId });
      utils.order.list.invalidate();
    },
  });
  const createTicketMut = trpc.ticket.create.useMutation({
    onSuccess: () => {
      utils.ticket.listByOrder.invalidate({ orderId });
      utils.ticket.listLinesByTicketIds.invalidate();
      utils.order.getById.invalidate({ orderId });
    },
  });
  const createTicketBatchMut = trpc.ticket.createBatch.useMutation({
    onSuccess: () => {
      utils.ticket.listByOrder.invalidate({ orderId });
      utils.ticket.listLinesByTicketIds.invalidate();
      utils.order.getById.invalidate({ orderId });
    },
  });
  const queueAllMut = trpc.ticket.queueAll.useMutation({
    onSuccess: () => {
      utils.ticket.listByOrder.invalidate({ orderId });
      utils.ticket.listLinesByTicketIds.invalidate();
      utils.order.getById.invalidate({ orderId });
      utils.order.list.invalidate();
    },
  });
  const releaseMut = trpc.order.release.useMutation({
    onSuccess: () => {
      utils.order.getById.invalidate({ orderId });
      utils.ticket.listByOrder.invalidate({ orderId });
      utils.order.list.invalidate();
    },
  });

  // Lookups
  const customerLookup = new Map<string, Customer>();
  for (const c of customersQuery.data ?? []) customerLookup.set(c.id, c);

  const projectLookup = new Map<string, Project>();
  for (const j of projectsQuery.data ?? []) projectLookup.set(j.id, j);

  const mixLookup = new Map<string, Mix>();
  for (const m of mixesQuery.data ?? []) mixLookup.set(m.id, m);

  const additiveLookup = new Map<string, Additive>();
  for (const a of additivesQuery.data ?? []) additiveLookup.set(a.id, a);

  const extraLookup = new Map<string, Extra>();
  for (const e of extrasQuery.data ?? []) extraLookup.set(e.id, e);

  const plantLookup = new Map<string, Plant>();
  for (const p of plantsQuery.data ?? []) plantLookup.set(p.id, p);

  const truckLookup = new Map<string, Truck>();
  for (const t of trucksQuery.data ?? []) truckLookup.set(t.id, t);

  const driverLookup = new Map<string, Worker>();
  for (const w of workersQuery.data ?? []) driverLookup.set(w.id, w);

  const orderLookup = new Map<string, Order>();
  if (orderQuery.data) orderLookup.set(orderQuery.data.id, orderQuery.data);

  const tickets = (ticketsQuery.data ?? []) as Ticket[];

  const orderLines: OrderLine[] = orderLinesQuery.data ?? [];

  const order: OrderDetailViewModel | null = orderQuery.data
    ? mapOrderDetail(
        orderQuery.data,
        orderLines,
        customerLookup,
        projectLookup,
        mixLookup,
        additiveLookup,
        extraLookup,
        plantLookup,
        tickets.length,
        tz,
      )
    : null;

  const ticketViewModels: TicketListViewModel[] = tickets.map((t) =>
    mapTicketForOrder(t, orderLookup, customerLookup, projectLookup, plantLookup, truckLookup, driverLookup, mixLookup, tz),
  );
  const ticketLines: TicketLineViewModel[] = (ticketLinesQuery.data ?? []).map((line) =>
    mapTicketLineForOrder(line, mixLookup, additiveLookup, extraLookup),
  );
  const ticketLinesByTicketId = new Map<string, TicketLineViewModel[]>();
  for (const line of ticketLines) {
    const lines = ticketLinesByTicketId.get(line.ticketId);
    if (lines) lines.push(line);
    else ticketLinesByTicketId.set(line.ticketId, [line]);
  }

  return {
    order,
    tickets: ticketViewModels,
    ticketLines,
    ticketLinesByTicketId,
    customers: customersQuery.data ?? [],
    projects: projectsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    plants: plantsQuery.data ?? [],
    trucks: trucksQuery.data ?? [],
    workers: workersQuery.data ?? [],
    isLoading:
      orderQuery.isLoading || ticketsQuery.isLoading || ticketLinesQuery.isLoading || customersQuery.isLoading ||
      projectsQuery.isLoading || mixesQuery.isLoading,
    error: orderQuery.error || ticketsQuery.error || ticketLinesQuery.error,
    updateOrder: (input: OrderUpdateInput) => updateMut.mutateAsync({ orderId, ...input }),
    cancelOrder: (reason: string) => cancelMut.mutateAsync({ orderId, reason }),
    holdOrder: (reason: string) => holdMut.mutateAsync({ orderId, reason }),
    resumeOrder: () => resumeMut.mutateAsync({ orderId }),
    releaseOrder: () => releaseMut.mutateAsync({ orderId }),
    timezone: tz,
    createTicket: (input: TicketCreateInput) => createTicketMut.mutateAsync(input),
    createTicketBatch: (tickets: TicketCreateInput[]) => createTicketBatchMut.mutateAsync({ tickets }),
    queueAll: (loads: {
      loadNumber: number;
      totalLoads: number;
      primaryOrderLineId?: string;
      quantityYd: number;
      scheduledTime: Date;
    }[]) =>
      queueAllMut.mutateAsync({ orderId, loads }),
  };
}
