import type {
  CancelReason, Customer, Mix, Order, Plant, Project, Ticket, TicketStatus, TicketUpdateInput,
  TicketListViewModel, TicketStatusPhase, UiTone, Worker,
} from "@dcop/types";
import { useMemo } from "react";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatTime } from "@/lib/format";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { formatTicketLoadLabel, getEffectiveOutcomeType, getEffectiveResponsibility } from "@/lib/ticket-utils";

const REF_STALE_TIME = 5 * 60 * 1000; // 5 min for reference data

/* ------------------------------------------------------------------ */
/*  Label / tone maps                                                   */
/* ------------------------------------------------------------------ */

const ticketStatusToneMap: Record<string, UiTone> = {
  scheduled: "info",
  assigned: "info",
  batching: "info",
  loaded: "info",
  in_transit: "info",
  at_site: "success",
  pouring: "success",
  washing: "success",
  returning: "info",
  at_plant: "info",
  completed: "success",
};

const billingStatusToneMap: Record<string, UiTone> = {
  unbilled: "neutral",
  ready_to_bill: "info",
  billed: "success",
  partially_billed: "warning",
  credit_issued: "warning",
  not_billable: "neutral",
  write_off: "danger",
  review_required: "warning",
};

function statusToPhase(status: string): TicketStatusPhase {
  switch (status) {
    case "scheduled":
    case "assigned":
      return "pre_dispatch";
    case "batching":
    case "loaded":
      return "at_plant";
    case "in_transit":
      return "in_transit";
    case "at_site":
    case "pouring":
    case "washing":
      return "on_site";
    case "returning":
    case "at_plant":
      return "returning";
    case "completed":
      return "terminal";
    default:
      return "pre_dispatch";
  }
}

/* ------------------------------------------------------------------ */
/*  Mapper                                                             */
/* ------------------------------------------------------------------ */

function mapTicketToViewModel(
  ticket: Ticket,
  orderLookup: Map<string, Order>,
  customerLookup: Map<string, Customer>,
  projectLookup: Map<string, Project>,
  plantLookup: Map<string, Plant>,
  truckLookup: Map<string, { id: string; truckNumber: string; name: string }>,
  workerLookup: Map<string, Worker>,
  mixLookup: Map<string, Mix>,
  timezone?: string | null,
): TicketListViewModel {
  const order = orderLookup.get(ticket.orderId);
  const customer = customerLookup.get(ticket.customerId);
  const project = ticket.projectId ? projectLookup.get(ticket.projectId) : null;
  const plant = plantLookup.get(ticket.plantId);
  const truck = ticket.truckId ? truckLookup.get(ticket.truckId) : null;
  const driver = ticket.driverId ? workerLookup.get(ticket.driverId) : null;
  const mix = mixLookup.get(ticket.mixId);

  const loadLabel = formatTicketLoadLabel(ticket.loadNumber, ticket.totalLoads);

  // Cycle time = departPlantTime → returnPlantTime (full round trip)
  let cycleTimeMin: number | null = null;
  if (ticket.departPlantTime && ticket.returnPlantTime) {
    cycleTimeMin = Math.round(
      (new Date(ticket.returnPlantTime).getTime() - new Date(ticket.departPlantTime).getTime()) /
        60_000,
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
    statusPhase: outcomeType === "cancelled" ? "terminal" : statusToPhase(ticket.status),
    billingStatus: ticket.billingStatus,
    billingStatusTone: billingStatusToneMap[ticket.billingStatus] ?? "neutral",
    voidedAt: ticket.voidedAt,
    outcomeType,
    responsibility,

    orderId: ticket.orderId,
    orderNumber: order?.orderNumber ?? "—",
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
    cycleTimeLabel: cycleTimeMin != null ? `${cycleTimeMin} min` : "—",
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

export function useTickets(startDate: string, endDate: string) {
  const utils = trpc.useUtils();

  // Tenant timezone for display formatting
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  // Queries
  const ticketsQuery = trpc.ticket.listByDateRange.useQuery({ startDate, endDate });
  const ordersQuery = trpc.order.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const customersQuery = trpc.customer.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const projectsQuery = trpc.project.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const trucksQuery = trpc.truck.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const workersQuery = trpc.worker.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  // Mutations (ticket creation is only available via useOrderDetail hook)
  const updateMut = trpc.ticket.update.useMutation({
    onSuccess: () => utils.ticket.invalidate(),
  });
  const cancelMut = trpc.ticket.cancel.useMutation({
    onSuccess: () => {
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  const deleteMut = trpc.ticket.delete.useMutation({
    onSuccess: () => {
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  const transitionMut = trpc.ticket.transition.useMutation({
    onSuccess: () => {
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
  });
  // Lookup maps (memoized to avoid rebuilding on every render)
  const orderLookup = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of ordersQuery.data ?? []) map.set(o.id, o);
    return map;
  }, [ordersQuery.data]);

  const customerLookup = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customersQuery.data ?? []) map.set(c.id, c);
    return map;
  }, [customersQuery.data]);

  const projectLookup = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projectsQuery.data ?? []) map.set(p.id, p);
    return map;
  }, [projectsQuery.data]);

  const plantLookup = useMemo(() => {
    const map = new Map<string, Plant>();
    for (const p of plantsQuery.data ?? []) map.set(p.id, p);
    return map;
  }, [plantsQuery.data]);

  const truckLookup = useMemo(() => {
    const map = new Map<string, { id: string; truckNumber: string; name: string }>();
    for (const t of (trucksQuery.data ?? []) as { id: string; truckNumber: string; name: string }[])
      map.set(t.id, t);
    return map;
  }, [trucksQuery.data]);

  const workerLookup = useMemo(() => {
    const map = new Map<string, Worker>();
    for (const w of workersQuery.data ?? []) map.set(w.id, w);
    return map;
  }, [workersQuery.data]);

  const mixLookup = useMemo(() => {
    const map = new Map<string, Mix>();
    for (const m of mixesQuery.data ?? []) map.set(m.id, m);
    return map;
  }, [mixesQuery.data]);

  // Map to view models
  const tickets: TicketListViewModel[] = useMemo(() =>
    ((ticketsQuery.data ?? []) as Ticket[]).map((t) =>
      mapTicketToViewModel(
        t, orderLookup, customerLookup, projectLookup, plantLookup, truckLookup, workerLookup, mixLookup, tz,
      ),
    ),
    [ticketsQuery.data, orderLookup, customerLookup, projectLookup, plantLookup, truckLookup, workerLookup, mixLookup, tz],
  );

  return {
    tickets,
    orders: ordersQuery.data ?? [],
    customers: customersQuery.data ?? [],
    projects: projectsQuery.data ?? [],
    plants: plantsQuery.data ?? [],
    trucks: (trucksQuery.data ?? []) as { id: string; truckNumber: string; name: string }[],
    workers: workersQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    isLoading:
      ticketsQuery.isLoading || ordersQuery.isLoading || customersQuery.isLoading ||
      projectsQuery.isLoading || plantsQuery.isLoading || trucksQuery.isLoading ||
      workersQuery.isLoading || mixesQuery.isLoading,
    error:
      ticketsQuery.error || ordersQuery.error || customersQuery.error ||
      projectsQuery.error || plantsQuery.error || trucksQuery.error ||
      workersQuery.error || mixesQuery.error,
    updateTicket: (ticketId: string, input: TicketUpdateInput) =>
      updateMut.mutateAsync({ ticketId, ...input }),
    cancelTicket: (ticketId: string, reason: CancelReason, notes?: string) =>
      cancelMut.mutateAsync({ ticketId, reason, notes }),
    deleteTicket: (ticketId: string) =>
      deleteMut.mutateAsync({ ticketId }),
    transitionTicket: (ticketId: string, toStatus: TicketStatus) =>
      transitionMut.mutateAsync({ ticketId, toStatus }),
  };
}
