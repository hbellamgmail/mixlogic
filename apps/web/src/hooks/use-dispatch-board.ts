import { useMemo } from "react";
import type { Order, Plant, Ticket, Truck, UiTone, Worker } from "@dcop/types";
import { TICKET_STATUS_LABELS } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatTicketLoadLabel, getEffectiveOutcomeType } from "@/lib/ticket-utils";
import { toast } from "sonner";

// ---------------------------------------------------------------------------
// View models
// ---------------------------------------------------------------------------

export interface DispatchBoardTruckViewModel {
  id: string;
  truckNumber: string;
  name: string;
  status: string;
  statusTone: UiTone;
  driverId: string | null;
  driverName: string | null;
  driverInitials: string | null;
  homePlantId: string;
  homePlantName: string;
  currentTicketId: string | null;
  currentTicket: DispatchBoardTicketViewModel | null;
  drumLoadedYd: number;
  drumTimeMin: number;
  drumCapacityYd: number;
  idleMinutes: number | null;
}

export interface DispatchBoardTicketViewModel {
  id: string;
  ticketNumber: string;
  orderId: string;
  orderNumber: string | null;
  status: string;
  statusLabel: string;
  loadLabel: string;
  quantityYd: number;
  quantityUnit: string;
  customerName: string | null;
  jobCode: string | null;
  mixName: string | null;
  plantName: string | null;
  truckNumber: string | null;
  driverName: string | null;
  drumTimeMin: number | null;
  scheduledTime: Date | null;
  scheduledTimeLabel: string | null;
  /** Minutes past scheduled time (positive = late). null if no scheduled time. */
  lateMinutes: number | null;
}

/** Order that still needs more loads dispatched. */
export interface NeedsLoadsOrderViewModel {
  id: string;
  orderNumber: string;
  customerName: string;
  jobCode: string | null;
  quantityOrdered: number;
  quantityDelivered: number;
  quantityInPipeline: number; // qty in scheduled/assigned/active tickets (not yet completed)
  quantityRemaining: number;  // ordered - delivered - inPipeline
  quantityUnit: string;
  requestedTime: Date;
  requestedTimeLabel: string;
  priority: string;
  mixName: string | null;
}

export type TruckGroup = {
  key: string;
  label: string;
  tone: UiTone;
  trucks: DispatchBoardTruckViewModel[];
};

// ---------------------------------------------------------------------------
// Status grouping
// ---------------------------------------------------------------------------

const STATUS_GROUPS: { key: string; label: string; tone: UiTone; statuses: string[] }[] = [
  { key: "available", label: "Available at Plant", tone: "success", statuses: ["at_plant", "idle"] },
  { key: "loading", label: "Loading", tone: "warning", statuses: ["loading"] },
  { key: "en_route", label: "En Route", tone: "info", statuses: ["en_route"] },
  { key: "on_site", label: "On Site", tone: "info", statuses: ["at_site"] },
  { key: "returning", label: "Returning", tone: "info", statuses: ["returning"] },
  { key: "down", label: "Out of Service", tone: "danger", statuses: ["down"] },
];

const statusToneMap: Record<string, UiTone> = {
  at_plant: "success",
  idle: "success",
  loading: "warning",
  en_route: "info",
  at_site: "info",
  returning: "info",
  down: "danger",
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

const REFETCH_INTERVAL = 30_000; // 30s auto-refresh for live data

export function useDispatchBoard() {
  const utils = trpc.useUtils();

  // Live truck data
  const trucksLiveQuery = trpc.truck.listLive.useQuery(undefined, {
    refetchInterval: REFETCH_INTERVAL,
  });

  // Today's tickets for context
  const ticketsQuery = trpc.ticket.listToday.useQuery(undefined, {
    refetchInterval: REFETCH_INTERVAL,
  });

  // Unassigned/scheduled tickets that need dispatch
  const scheduledTicketsQuery = trpc.ticket.listByStatus.useQuery(
    { status: "scheduled" },
    { refetchInterval: REFETCH_INTERVAL },
  );

  // Reference data
  const plantsQuery = trpc.plant.list.useQuery();
  const workersQuery = trpc.worker.list.useQuery();
  const ordersQuery = trpc.order.list.useQuery();
  const customersQuery = trpc.customer.list.useQuery();
  const jobsQuery = trpc.job.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();

  // Transition mutation
  const transitionMut = trpc.ticket.transition.useMutation({
    onSuccess: () => {
      utils.ticket.listToday.invalidate();
      utils.ticket.listByStatus.invalidate();
      utils.truck.listLive.invalidate();
      toast.success("Ticket status updated.");
    },
    onError: (err) => toast.error(err.message ?? "Failed to update ticket status."),
  });

  // Lookup maps
  const plantMap = useMemo(() => {
    const m = new Map<string, Plant>();
    for (const p of plantsQuery.data ?? []) m.set(p.id, p);
    return m;
  }, [plantsQuery.data]);

  const workerMap = useMemo(() => {
    const m = new Map<string, Worker>();
    for (const w of workersQuery.data ?? []) m.set(w.id, w);
    return m;
  }, [workersQuery.data]);

  const ticketMap = useMemo(() => {
    const m = new Map<string, Ticket>();
    for (const t of (ticketsQuery.data ?? []) as Ticket[]) m.set(t.id, t);
    return m;
  }, [ticketsQuery.data]);

  const truckMap = useMemo(() => {
    const m = new Map<string, Truck>();
    for (const t of (trucksLiveQuery.data ?? []) as Truck[]) m.set(t.id, t);
    return m;
  }, [trucksLiveQuery.data]);

  const orderMap = useMemo(() => {
    const m = new Map<string, Order>();
    for (const o of (ordersQuery.data ?? []) as Order[]) m.set(o.id, o);
    return m;
  }, [ordersQuery.data]);

  const customerMap = useMemo(() => {
    const m = new Map<string, { name: string }>();
    for (const c of customersQuery.data ?? []) m.set(c.id, c);
    return m;
  }, [customersQuery.data]);

  const jobMap = useMemo(() => {
    const m = new Map<string, { code: string }>();
    for (const j of jobsQuery.data ?? []) m.set(j.id, j);
    return m;
  }, [jobsQuery.data]);

  const mixMap = useMemo(() => {
    const m = new Map<string, { code: string; name: string }>();
    for (const mx of mixesQuery.data ?? []) m.set(mx.id, mx);
    return m;
  }, [mixesQuery.data]);

  // Map ticket to board view model
  function mapTicketVm(ticket: Ticket): DispatchBoardTicketViewModel {
    const order = orderMap.get(ticket.orderId);
    const customer = order ? customerMap.get(order.customerId) : null;
    const job = order?.jobId ? jobMap.get(order.jobId) : null;
    const mix = mixMap.get(ticket.mixId);
    const plant = plantMap.get(ticket.plantId);
    const truck = ticket.truckId ? truckMap.get(ticket.truckId) : null;
    const driver = ticket.driverId ? workerMap.get(ticket.driverId) : null;

    const scheduledDate = ticket.scheduledTime ? new Date(ticket.scheduledTime) : null;
    let lateMinutes: number | null = null;
    if (scheduledDate && (ticket.status === "scheduled" || ticket.status === "assigned")) {
      const diff = Math.round((Date.now() - scheduledDate.getTime()) / 60_000);
      if (diff > 0) lateMinutes = diff;
    }

    return {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      orderId: ticket.orderId,
      orderNumber: order?.orderNumber ?? null,
      status: ticket.status,
      statusLabel: TICKET_STATUS_LABELS[ticket.status] ?? ticket.status,
      loadLabel: formatTicketLoadLabel(ticket.loadNumber, ticket.totalLoads),
      quantityYd: ticket.quantityYd,
      quantityUnit: ticket.quantityUnit,
      customerName: customer?.name ?? null,
      jobCode: job?.code ?? null,
      mixName: mix ? `${mix.code} — ${mix.name}` : null,
      plantName: plant?.name ?? null,
      truckNumber: truck?.truckNumber ?? null,
      driverName: driver ? `${driver.firstName} ${driver.lastName}` : null,
      drumTimeMin: ticket.batchEndTime
        ? Math.round((Date.now() - new Date(ticket.batchEndTime).getTime()) / 60_000)
        : null,
      scheduledTime: scheduledDate,
      scheduledTimeLabel: scheduledDate
        ? scheduledDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
        : null,
      lateMinutes,
    };
  }

  // Map trucks to view models
  const trucks = useMemo((): DispatchBoardTruckViewModel[] => {
    return ((trucksLiveQuery.data ?? []) as Truck[]).map((truck) => {
      const driver = truck.driverId ? workerMap.get(truck.driverId) : null;
      const homePlant = plantMap.get(truck.homePlantId);
      const currentTicket = truck.currentTicketId ? ticketMap.get(truck.currentTicketId) : null;

      let idleMinutes: number | null = null;
      if ((truck.status === "at_plant" || truck.status === "idle") && truck.lastDispatchUpdate) {
        idleMinutes = Math.round((Date.now() - new Date(truck.lastDispatchUpdate).getTime()) / 60_000);
      }

      return {
        id: truck.id,
        truckNumber: truck.truckNumber,
        name: truck.name,
        status: truck.status,
        statusTone: statusToneMap[truck.status] ?? "neutral",
        driverId: truck.driverId,
        driverName: driver ? `${driver.firstName} ${driver.lastName}` : null,
        driverInitials: driver?.initials ?? null,
        homePlantId: truck.homePlantId,
        homePlantName: homePlant?.name ?? "Unknown",
        currentTicketId: truck.currentTicketId,
        currentTicket: currentTicket ? mapTicketVm(currentTicket) : null,
        drumLoadedYd: truck.drumLoadedYd,
        drumTimeMin: truck.drumTimeMin,
        drumCapacityYd: truck.drumCapacityYd,
        idleMinutes,
      };
    });
  }, [trucksLiveQuery.data, workerMap, plantMap, ticketMap, orderMap, customerMap, jobMap, mixMap]);

  // Group trucks by status
  const truckGroups = useMemo((): TruckGroup[] => {
    return STATUS_GROUPS
      .map((group) => ({
        key: group.key,
        label: group.label,
        tone: group.tone,
        trucks: trucks.filter((t) => group.statuses.includes(t.status)),
      }))
      .filter((g) => g.trucks.length > 0);
  }, [trucks]);

  // ── Section 1: "Next Up" — scheduled/assigned tickets sorted by time ──
  const upcomingQueue = useMemo((): DispatchBoardTicketViewModel[] => {
    const scheduled = ((scheduledTicketsQuery.data ?? []) as Ticket[]).map(mapTicketVm);
    // Also include "assigned" tickets from today that haven't started batching
    const assignedToday = ((ticketsQuery.data ?? []) as Ticket[])
      .filter((t) => t.status === "assigned")
      .map(mapTicketVm);
    const combined = [...scheduled, ...assignedToday];
    // Sort by scheduled time (earliest first), nulls at end
    combined.sort((a, b) => {
      if (!a.scheduledTime && !b.scheduledTime) return 0;
      if (!a.scheduledTime) return 1;
      if (!b.scheduledTime) return -1;
      return a.scheduledTime.getTime() - b.scheduledTime.getTime();
    });
    return combined;
  }, [scheduledTicketsQuery.data, ticketsQuery.data, orderMap, customerMap, jobMap, mixMap, plantMap, truckMap, workerMap]);

  // ── Section 2: "Needs Loads" — orders with unfulfilled quantity ──
  const ACTIVE_TICKET_STATUSES = new Set([
    "scheduled", "assigned", "batching", "loaded", "in_transit", "at_site", "pouring", "returning",
  ]);

  const needsLoadsOrders = useMemo((): NeedsLoadsOrderViewModel[] => {
    const today = new Date().toISOString().split("T")[0];
    const allTickets = (ticketsQuery.data ?? []) as Ticket[];
    const scheduledTickets = (scheduledTicketsQuery.data ?? []) as Ticket[];
    const allTicketsCombined = [...allTickets, ...scheduledTickets];

    // Group active/scheduled ticket quantities by orderId
    const pipelineByOrder = new Map<string, number>();
    for (const t of allTicketsCombined) {
      const outcomeType = getEffectiveOutcomeType(t);
      if (ACTIVE_TICKET_STATUSES.has(t.status) && !t.voidedAt && outcomeType == null) {
        pipelineByOrder.set(t.orderId, (pipelineByOrder.get(t.orderId) ?? 0) + t.quantityYd);
      }
    }

    const result: NeedsLoadsOrderViewModel[] = [];
    for (const order of orderMap.values()) {
      // Only show today's orders in active statuses
      if (order.deliveryDate !== today) continue;
      if (["completed", "cancelled", "invoiced"].includes(order.status)) continue;

      const inPipeline = pipelineByOrder.get(order.id) ?? 0;
      const remaining = order.quantityOrdered - order.quantityDelivered - inPipeline;
      if (remaining <= 0) continue; // fully covered

      const customer = customerMap.get(order.customerId);
      const job = order.jobId ? jobMap.get(order.jobId) : null;
      const mix = mixMap.get(order.mixId);

      result.push({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: customer?.name ?? "Unknown",
        jobCode: job?.code ?? null,
        quantityOrdered: order.quantityOrdered,
        quantityDelivered: order.quantityDelivered,
        quantityInPipeline: inPipeline,
        quantityRemaining: remaining,
        quantityUnit: order.quantityUnit,
        requestedTime: new Date(order.requestedTime),
        requestedTimeLabel: new Date(order.requestedTime).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
        priority: order.priority,
        mixName: mix ? `${mix.code}` : null,
      });
    }

    // Sort: urgent/rush first, then by requested time
    const priorityWeight: Record<string, number> = { urgent: 0, rush: 1, normal: 2 };
    result.sort((a, b) => {
      const pa = priorityWeight[a.priority] ?? 2;
      const pb = priorityWeight[b.priority] ?? 2;
      if (pa !== pb) return pa - pb;
      return a.requestedTime.getTime() - b.requestedTime.getTime();
    });

    return result;
  }, [orderMap, customerMap, jobMap, mixMap, ticketsQuery.data, scheduledTicketsQuery.data]);

  // Summary counts
  const summary = useMemo(() => {
    const available = trucks.filter((t) => t.status === "at_plant" || t.status === "idle").length;
    const enRoute = trucks.filter((t) => t.status === "en_route").length;
    const onSite = trucks.filter((t) => t.status === "at_site").length;
    const loading = trucks.filter((t) => t.status === "loading").length;
    const returning = trucks.filter((t) => t.status === "returning").length;
    const down = trucks.filter((t) => t.status === "down").length;
    return {
      total: trucks.length, available, enRoute, onSite, loading, returning, down,
      upcomingCount: upcomingQueue.length,
      needsLoadsCount: needsLoadsOrders.length,
    };
  }, [trucks, upcomingQueue, needsLoadsOrders]);

  return {
    truckGroups,
    trucks,
    upcomingQueue,
    needsLoadsOrders,
    summary,
    isLoading:
      trucksLiveQuery.isLoading || ticketsQuery.isLoading || plantsQuery.isLoading ||
      workersQuery.isLoading || ordersQuery.isLoading,
    error: trucksLiveQuery.error || ticketsQuery.error,
    isTransitioning: transitionMut.isPending,

    transitionTicket: (ticketId: string, toStatus: string, opts?: { driverId?: string }) =>
      transitionMut.mutateAsync({
        ticketId,
        toStatus: toStatus as Parameters<typeof transitionMut.mutateAsync>[0]["toStatus"],
        ...opts,
      } as Parameters<typeof transitionMut.mutateAsync>[0]),
  };
}
