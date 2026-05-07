import type {
  CancelReason, Customer, Mix, Order, Plant, Project, RejectReason, ReturnDisposition, ReturnReason, Ticket,
  TicketDetailViewModel, TicketLine, TicketLineViewModel, TicketResponsibility, TicketTimelineEventViewModel,
  TicketStatus, TicketUpdateInput, UiTone, Worker,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatTime, formatTimestamp } from "@/lib/format";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { formatTicketLoadLabel, getEffectiveOutcomeType, getEffectiveResponsibility } from "@/lib/ticket-utils";

/* ------------------------------------------------------------------ */
/*  Label maps                                                         */
/* ------------------------------------------------------------------ */

const ticketStatusToneMap: Record<string, UiTone> = {
  scheduled: "neutral",
  assigned: "info", batching: "info", loaded: "info",
  in_transit: "info", at_site: "success", pouring: "success",
  washing: "success", returning: "info", at_plant: "info",
  completed: "success",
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
  completed: "terminal",
};

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapTicketDetail(
  ticket: Ticket,
  ticketLines: TicketLine[],
  orderLookup: Map<string, Order>,
  customerLookup: Map<string, Customer>,
  projectLookup: Map<string, Project>,
  plantLookup: Map<string, Plant>,
  truckLookup: Map<string, { id: string; truckNumber: string; name: string }>,
  workerLookup: Map<string, Worker>,
  mixLookup: Map<string, Mix>,
  timezone?: string | null,
): TicketDetailViewModel {
  const order = orderLookup.get(ticket.orderId);
  const customer = customerLookup.get(ticket.customerId);
  const project = ticket.projectId ? projectLookup.get(ticket.projectId) : null;
  const plant = plantLookup.get(ticket.plantId);
  const truck = ticket.truckId ? truckLookup.get(ticket.truckId) : null;
  const driver = ticket.driverId ? workerLookup.get(ticket.driverId) : null;
  const mix = mixLookup.get(ticket.mixId);

  const loadLabel = formatTicketLoadLabel(ticket.loadNumber, ticket.totalLoads);

  let cycleTimeMin: number | null = null;
  if (ticket.departPlantTime && ticket.returnPlantTime) {
    cycleTimeMin = Math.round(
      (new Date(ticket.returnPlantTime).getTime() - new Date(ticket.departPlantTime).getTime()) / 60_000,
    );
  }

  const outcomeType = getEffectiveOutcomeType(ticket);
  const responsibility = getEffectiveResponsibility(ticket);
  const lines: TicketLineViewModel[] = ticketLines.map((line) => {
    const productLabel = line.productCodeSnapshot && line.productNameSnapshot
      ? `${line.productCodeSnapshot} - ${line.productNameSnapshot}`
      : line.productNameSnapshot ?? line.productCodeSnapshot ?? line.productId;

    return {
      id: line.id,
      ticketId: line.ticketId,
      lineNo: line.lineNo,
      lineType: line.lineType,
      orderLineId: line.orderLineId,
      projectLineId: line.projectLineId,
      productId: line.productId,
      productLabel,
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
  });

  return {
    // List fields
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
    mixName: mix ? `${mix.code} \u2014 ${mix.name}` : "Unknown",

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

    // Detail fields
    plantMixId: ticket.plantMixId,
    quantityOrdered: ticket.quantityOrdered,
    cumulativeDelivered: ticket.cumulativeDelivered,

    assignedTime: ticket.assignedTime,
    batchStartTime: ticket.batchStartTime,
    batchEndTime: ticket.batchEndTime,
    waterAddedTime: ticket.waterAddedTime,
    departPlantTime: ticket.departPlantTime,
    arriveAtSiteTime: ticket.arriveAtSiteTime,
    startPourTime: ticket.startPourTime,
    endPourTime: ticket.endPourTime,
    departSiteTime: ticket.departSiteTime,
    returnPlantTime: ticket.returnPlantTime,

    actualWeights: ticket.actualWeights,
    targetWeights: ticket.targetWeights,
    waterTotal: ticket.waterTotal,
    waterWithheld: ticket.waterWithheld,
    maxWaterAllowedAtSite: ticket.maxWaterAllowedAtSite,
    waterAddedAtSite: ticket.waterAddedAtSite,

    slump: ticket.slump,
    airContent: ticket.airContent,
    concreteTemperature: ticket.concreteTemperature,
    ambientTemperature: ticket.ambientTemperature,
    unitWeight: ticket.unitWeight,

    timeLimitForDischarge: ticket.timeLimitForDischarge,

    returnReason: ticket.returnReason,
    returnNotes: ticket.returnNotes,
    returnDisposition: ticket.returnDisposition,

    // Outcome (unified exception audit)
    outcomeAt: ticket.outcomeAt ?? null,
    outcomeReason: ticket.outcomeReason ?? null,
    outcomeNotes: ticket.outcomeNotes ?? null,
    outcomeBy: ticket.outcomeBy ?? null,

    // Void (billing clerk action)
    voidedBy: ticket.voidedBy,
    voidReason: ticket.voidReason,

    customerSignature: ticket.customerSignature,
    signedByName: ticket.signedByName,
    signedAt: ticket.signedAt,

    waitTimeMin: ticket.waitTimeMin,
    shortLoadFee: ticket.shortLoadFee,
    waitTimeFee: ticket.waitTimeFee,
    overtimeSurcharge: ticket.overtimeSurcharge,

    copilotReasoning: ticket.copilotReasoning,
    dispatcherOverride: ticket.dispatcherOverride,
    overrideDetails: ticket.overrideDetails,
    predictedEtaToSite: ticket.predictedEtaToSite,
    predictedDrumTime: ticket.predictedDrumTime,
    predictedWaitAtSite: ticket.predictedWaitAtSite,
    predictedRoundTrip: ticket.predictedRoundTrip,

    lines,

    notes: ticket.notes,
  };
}

/* ------------------------------------------------------------------ */
/*  Timeline builder                                                   */
/* ------------------------------------------------------------------ */

function buildTimeline(ticket: Ticket, timezone?: string | null): TicketTimelineEventViewModel[] {
  const steps: { label: string; ts: Date | null }[] = [
    { label: "Scheduled", ts: ticket.scheduledTime },
    { label: "Assigned", ts: ticket.assignedTime },
    { label: "Batch Start", ts: ticket.batchStartTime },
    { label: "Batch End", ts: ticket.batchEndTime },
    { label: "Depart Plant", ts: ticket.departPlantTime },
    { label: "Arrive Site", ts: ticket.arriveAtSiteTime },
    { label: "Start Pour", ts: ticket.startPourTime },
    { label: "End Pour", ts: ticket.endPourTime },
    { label: "Depart Site", ts: ticket.departSiteTime },
    { label: "Return Plant", ts: ticket.returnPlantTime },
  ];

  return steps.map((step, idx) => {
    const prev = idx > 0 ? steps[idx - 1].ts : null;
    let elapsedFromPrevLabel: string | null = null;
    if (step.ts && prev) {
      const elapsed = Math.round(
        (new Date(step.ts).getTime() - new Date(prev).getTime()) / 60_000,
      );
      elapsedFromPrevLabel = `${elapsed} min`;
    }
    return {
      label: step.label,
      timestamp: step.ts,
      timestampLabel: step.ts
        ? formatTimestamp(step.ts, timezone)
        : "Pending",
      isCompleted: step.ts != null,
      elapsedFromPrevLabel,
    };
  });
}

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

export function useTicketDetail(ticketId: string) {
  const utils = trpc.useUtils();

  // Tenant timezone for display formatting
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  const ticketQuery = trpc.ticket.getById.useQuery({ ticketId }, { enabled: !!ticketId });
  const ordersQuery = trpc.order.list.useQuery();
  const customersQuery = trpc.customer.list.useQuery();
  const projectsQuery = trpc.project.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();
  const trucksQuery = trpc.truck.list.useQuery();
  const workersQuery = trpc.worker.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();
  const ticketLinesQuery = trpc.ticket.listLines.useQuery({ ticketId }, { enabled: !!ticketId });
  const extrasQuery = trpc.ticket.listExtras.useQuery({ ticketId }, { enabled: !!ticketId });
  const additivesQuery = trpc.ticket.listAdditives.useQuery({ ticketId }, { enabled: !!ticketId });

  const updateMut = trpc.ticket.update.useMutation({
    onSuccess: () => {
      utils.ticket.getById.invalidate({ ticketId });
      utils.ticket.listLines.invalidate({ ticketId });
      utils.ticket.invalidate();
    },
  });
  const cancelMut = trpc.ticket.cancel.useMutation({
    onSuccess: () => {
      utils.ticket.getById.invalidate({ ticketId });
      utils.ticket.listLines.invalidate({ ticketId });
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  const addExtraMut = trpc.ticket.addExtra.useMutation({
    onSuccess: () => utils.ticket.listExtras.invalidate({ ticketId }),
  });
  const removeExtraMut = trpc.ticket.removeExtra.useMutation({
    onSuccess: () => utils.ticket.listExtras.invalidate({ ticketId }),
  });
  const addAdditiveMut = trpc.ticket.addAdditive.useMutation({
    onSuccess: () => utils.ticket.listAdditives.invalidate({ ticketId }),
  });
  const removeAdditiveMut = trpc.ticket.removeAdditive.useMutation({
    onSuccess: () => utils.ticket.listAdditives.invalidate({ ticketId }),
  });
  const transitionMut = trpc.ticket.transition.useMutation({
    onSuccess: () => {
      utils.ticket.getById.invalidate({ ticketId });
      utils.ticket.listLines.invalidate({ ticketId });
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  const markReturnedMut = trpc.ticket.markReturned.useMutation({
    onSuccess: () => {
      utils.ticket.getById.invalidate({ ticketId });
      utils.ticket.listLines.invalidate({ ticketId });
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  const markRejectedMut = trpc.ticket.markRejected.useMutation({
    onSuccess: () => {
      utils.ticket.getById.invalidate({ ticketId });
      utils.ticket.listLines.invalidate({ ticketId });
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  // Void is admin-gated on the backend. The web app does not have role-aware UI gating yet.
  const voidMut = trpc.ticket.void.useMutation({
    onSuccess: () => {
      utils.ticket.getById.invalidate({ ticketId });
      utils.ticket.listLines.invalidate({ ticketId });
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  // Lookups
  const orderLookup = new Map<string, Order>();
  for (const o of ordersQuery.data ?? []) orderLookup.set(o.id, o);

  const customerLookup = new Map<string, Customer>();
  for (const c of customersQuery.data ?? []) customerLookup.set(c.id, c);

  const projectLookup = new Map<string, Project>();
  for (const p of projectsQuery.data ?? []) projectLookup.set(p.id, p);

  const plantLookup = new Map<string, Plant>();
  for (const p of plantsQuery.data ?? []) plantLookup.set(p.id, p);

  const truckLookup = new Map<string, { id: string; truckNumber: string; name: string }>();
  for (const t of (trucksQuery.data ?? []) as { id: string; truckNumber: string; name: string }[])
    truckLookup.set(t.id, t);

  const workerLookup = new Map<string, Worker>();
  for (const w of workersQuery.data ?? []) workerLookup.set(w.id, w);

  const mixLookup = new Map<string, Mix>();
  for (const m of mixesQuery.data ?? []) mixLookup.set(m.id, m);

  const rawTicket = ticketQuery.data as Ticket | undefined;
  const rawTicketLines = ticketLinesQuery.data ?? [];

  const ticket: TicketDetailViewModel | null = rawTicket
    ? mapTicketDetail(rawTicket, rawTicketLines, orderLookup, customerLookup, projectLookup, plantLookup, truckLookup, workerLookup, mixLookup, tz)
    : null;

  const timeline: TicketTimelineEventViewModel[] = rawTicket ? buildTimeline(rawTicket, tz) : [];

  return {
    ticket,
    timeline,
    extras: extrasQuery.data ?? [],
    ticketAdditives: additivesQuery.data ?? [],
    isLoading:
      ticketQuery.isLoading || ordersQuery.isLoading || customersQuery.isLoading ||
      projectsQuery.isLoading || plantsQuery.isLoading || trucksQuery.isLoading ||
      workersQuery.isLoading || mixesQuery.isLoading || ticketLinesQuery.isLoading,
    error: ticketQuery.error || ticketLinesQuery.error,
    updateTicket: (input: TicketUpdateInput) => updateMut.mutateAsync({ ticketId, ...input }),
    cancelTicket: (reason: CancelReason, notes?: string) =>
      cancelMut.mutateAsync({ ticketId, reason, notes }),
    voidTicket: (reason: string) => voidMut.mutateAsync({ ticketId, reason }),
    addExtra: (extraId: string, quantity: number, unitPrice: number, waived?: boolean) =>
      addExtraMut.mutateAsync({ ticketId, extraId, quantity, unitPrice, amount: quantity * unitPrice, waived }),
    removeExtra: (ticketExtraId: string) => removeExtraMut.mutateAsync({ ticketExtraId }),
    addAdditive: (additiveId: string, dosage: number, dosageUom: string) =>
      addAdditiveMut.mutateAsync({ ticketId, additiveId, dosage, dosageUom }),
    removeAdditive: (ticketAdditiveId: string) => removeAdditiveMut.mutateAsync({ ticketAdditiveId }),
    transitionTicket: (toStatus: TicketStatus) => transitionMut.mutateAsync({ ticketId, toStatus }),
    markReturnedTicket: (
      reason: ReturnReason,
      returnDisposition: ReturnDisposition,
      responsibility: Exclude<TicketResponsibility, "none">,
      notes?: string,
      fulfilledQuantityYd?: number,
    ) => markReturnedMut.mutateAsync({ ticketId, reason, returnDisposition, responsibility, notes, fulfilledQuantityYd }),
    markRejectedTicket: (
      reason: RejectReason,
      responsibility: Exclude<TicketResponsibility, "none">,
      fulfilledQuantityYd: number,
      notes?: string,
    ) => markRejectedMut.mutateAsync({ ticketId, reason, responsibility, fulfilledQuantityYd, notes }),
    assignTruckDriver: (truckId?: string, driverId?: string) =>
      updateMut.mutateAsync({ ticketId, ...(truckId !== undefined && { truckId }), ...(driverId !== undefined && { driverId }) }),
    isTransitioning: transitionMut.isPending ||
      markReturnedMut.isPending || markRejectedMut.isPending || cancelMut.isPending || voidMut.isPending,
  };
}
