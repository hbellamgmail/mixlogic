import { useCallback, useMemo } from "react";
import type {
  Customer,
  DispatchJobViewModel,
  DispatchNeedsLoadsOrderViewModel,
  DispatchOrderViewModel,
  DispatchQueueTicketViewModel,
  DispatchTicketViewModel,
  DispatchTimeGroup,
  FleetSidebarSummaryViewModel,
  FleetSidebarTruckViewModel,
  Job,
  Mix,
  Order,
  Plant,
  PlantCapacitySlotViewModel,
  PlantCapacityViewModel,
  Ticket,
  TicketStage,
  Truck,
  UiTone,
  Worker,
} from "@dcop/types";

import { formatAddress, formatLastUpdate, formatTime } from "@/lib/format";
import {
  getDispatchOrderState,
  getDispatchPipelineSummary,
  getDispatchToday,
  getTicketLateMinutes,
  isTicketNeedingTruck,
} from "@/lib/dispatch/dispatch-selectors";
import { formatTicketLoadLabel, getEffectiveOutcomeType, getEffectiveResponsibility } from "@/lib/ticket-utils";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useRealtimeInvalidation } from "./use-realtime-invalidation";
import { useTenantSettings } from "./use-tenant-settings";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FALLBACK_POLL_INTERVAL = 30_000; // Polling fallback when WebSocket is disconnected

/** Map ticket status → TicketStage for the dispatch jobs view */
const STATUS_TO_STAGE: Record<string, TicketStage> = {
  scheduled: "queued",
  assigned: "queued",
  batching: "at_plant",
  loaded: "loading",
  in_transit: "in_transit",
  at_site: "at_site",
  pouring: "pouring",
  washing: "pouring",
  returning: "returning",
  at_plant: "at_plant",
  completed: "complete",
};

/** Map truck status → fleet sidebar stage */
const TRUCK_STATUS_TO_STAGE: Record<string, TicketStage | "idle" | "down"> = {
  at_plant: "at_plant",
  idle: "idle",
  loading: "loading",
  en_route: "in_transit",
  at_site: "at_site",
  returning: "returning",
  down: "down",
};

const STAGE_TONE: Record<TicketStage | "idle" | "down", UiTone> = {
  queued: "neutral",
  at_plant: "neutral",
  loading: "success",
  in_transit: "info",
  at_site: "success",
  pouring: "success",
  returning: "neutral",
  complete: "neutral",
  idle: "success",
  down: "danger",
};

const STAGE_LABEL: Record<TicketStage | "idle" | "down", string> = {
  queued: "Queued",
  at_plant: "At plant",
  loading: "Loading",
  in_transit: "En route",
  at_site: "At site",
  pouring: "Pouring",
  returning: "Returning",
  complete: "Complete",
  idle: "Available",
  down: "Down",
};

/** Truck stages where driver reassignment is allowed */
const REASSIGNABLE_STAGES = new Set(["idle", "at_plant", "down"]);

const ACTIVE_TICKET_STATUSES = new Set([
  "scheduled", "assigned", "batching", "loaded", "in_transit", "at_site", "pouring", "returning",
]);

const TERMINAL_ORDER_STATUSES = new Set(["completed", "cancelled", "invoiced"]);

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useDispatchJobs() {
  const utils = trpc.useUtils();
  const { tenantSettings, isLoading: tenantSettingsLoading } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;
  const today = useMemo(() => getDispatchToday(tz), [tz]);
  const { isConnected: realtimeConnected } = useRealtimeInvalidation();

  // When WebSocket is connected, no polling needed — nudges trigger refetch.
  // When disconnected, fall back to periodic polling.
  const refetchInterval = realtimeConnected ? false as const : FALLBACK_POLL_INTERVAL;

  // ── Mutations ────────────────────────────────────────────────────────
  const createTicketMut = trpc.ticket.create.useMutation({
    onSuccess: () => {
      utils.ticket.invalidate();
      utils.truck.listLive.invalidate();
      utils.order.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to dispatch load."),
  });
  const releaseMut = trpc.order.release.useMutation({
    onSuccess: () => {
      utils.order.invalidate();
      utils.ticket.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to release order."),
  });

  // ── Queries ──────────────────────────────────────────────────────────

  // Hot data: short staleTime prevents refetch storms during burst activity
  const HOT_STALE_TIME = 2_000;
  const ordersQuery = trpc.order.listByDate.useQuery(
    { deliveryDate: today },
    { refetchInterval, staleTime: HOT_STALE_TIME },
  );
  const ticketsQuery = trpc.ticket.listToday.useQuery(undefined, {
    refetchInterval,
    staleTime: HOT_STALE_TIME,
  });
  const scheduledTicketsQuery = trpc.ticket.listByStatus.useQuery(
    { status: "scheduled" },
    { refetchInterval, staleTime: HOT_STALE_TIME },
  );
  const trucksQuery = trpc.truck.listLive.useQuery(undefined, {
    refetchInterval,
    staleTime: HOT_STALE_TIME,
  });

  // Reference data: changes infrequently, never needs polling
  const REF_STALE_TIME = 5 * 60_000;
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const workersQuery = trpc.worker.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const jobsQuery = trpc.job.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const customersQuery = trpc.customer.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  // ── Lookup maps ──────────────────────────────────────────────────────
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

  const jobMap = useMemo(() => {
    const m = new Map<string, Job>();
    for (const j of (jobsQuery.data ?? []) as Job[]) m.set(j.id, j);
    return m;
  }, [jobsQuery.data]);

  const customerMap = useMemo(() => {
    const m = new Map<string, Customer>();
    for (const c of (customersQuery.data ?? []) as Customer[]) m.set(c.id, c);
    return m;
  }, [customersQuery.data]);

  const mixMap = useMemo(() => {
    const m = new Map<string, Mix>();
    for (const mx of (mixesQuery.data ?? []) as Mix[]) m.set(mx.id, mx);
    return m;
  }, [mixesQuery.data]);

  const orderMap = useMemo(() => {
    const m = new Map<string, Order>();
    for (const o of (ordersQuery.data ?? []) as Order[]) m.set(o.id, o);
    return m;
  }, [ordersQuery.data]);

  const truckMap = useMemo(() => {
    const m = new Map<string, Truck>();
    for (const t of (trucksQuery.data ?? []) as Truck[]) m.set(t.id, t);
    return m;
  }, [trucksQuery.data]);

  // Merge today's tickets + scheduled tickets (deduped)
  const allTickets = useMemo(() => {
    const seen = new Set<string>();
    const result: Ticket[] = [];
    for (const t of (ticketsQuery.data ?? []) as Ticket[]) {
      if (!seen.has(t.id)) { seen.add(t.id); result.push(t); }
    }
    for (const t of (scheduledTicketsQuery.data ?? []) as Ticket[]) {
      const isTenantToday =
        !!t.scheduledTime &&
        getDispatchToday(tz, t.scheduledTime) === today;
      const belongsToTodayOrder = orderMap.has(t.orderId);
      if (!isTenantToday && !belongsToTodayOrder) continue;
      if (!seen.has(t.id)) { seen.add(t.id); result.push(t); }
    }
    return result;
  }, [ticketsQuery.data, scheduledTicketsQuery.data, orderMap, today, tz]);

  // Group tickets by orderId
  const ticketsByOrderMap = useMemo(() => {
    const m = new Map<string, Ticket[]>();
    for (const t of allTickets) {
      const arr = m.get(t.orderId);
      if (arr) arr.push(t);
      else m.set(t.orderId, [t]);
    }
    return m;
  }, [allTickets]);

  // Ticket lookup for truck→ticket→order→job resolution
  const ticketMap = useMemo(() => {
    const m = new Map<string, Ticket>();
    for (const t of allTickets) m.set(t.id, t);
    return m;
  }, [allTickets]);

  // ── Mappers ──────────────────────────────────────────────────────────

  function mapTicket(ticket: Ticket): DispatchTicketViewModel {
    const outcomeType = getEffectiveOutcomeType(ticket);
    const responsibility = getEffectiveResponsibility(ticket);
    const stage = outcomeType === "cancelled"
      ? "complete" as TicketStage
      : (STATUS_TO_STAGE[ticket.status] ?? "queued");
    const truck = ticket.truckId ? truckMap.get(ticket.truckId) : null;
    const hasTruck = !!ticket.truckId;
    const lateMinutes = getTicketLateMinutes(ticket, new Date());

    // Metric label
    let metricLabel: string;
    switch (stage) {
      case "queued":
        if (!hasTruck) {
          metricLabel = "Needs truck";
        } else if (ticket.scheduledTime) {
          metricLabel = formatTime(ticket.scheduledTime, tz);
        } else {
          metricLabel = "Assigned";
        }
        break;
      case "at_plant":
        metricLabel = "Batching";
        break;
      case "loading": {
        const min = ticket.batchEndTime
          ? Math.max(0, Math.round((Date.now() - new Date(ticket.batchEndTime).getTime()) / 60_000))
          : 0;
        metricLabel = `Drum ${min}m`;
        break;
      }
      case "in_transit":
        metricLabel = ticket.scheduledTime ? `ETA ${formatTime(ticket.scheduledTime, tz)}` : "En route";
        break;
      case "at_site":
      case "pouring": {
        const min = ticket.arriveAtSiteTime
          ? Math.round((Date.now() - new Date(ticket.arriveAtSiteTime).getTime()) / 60_000)
          : 0;
        metricLabel = `On site ${min}m`;
        break;
      }
      case "returning":
        metricLabel = "Returning";
        break;
      case "complete":
        metricLabel = "Done";
        break;
      default:
        metricLabel = "";
    }

    // Tone
    let tone: UiTone = STAGE_TONE[stage];
    if (outcomeType === "rejected") {
      tone = "danger";
    } else if (outcomeType === "returned") {
      tone = "warning";
    } else if (stage === "queued" && !hasTruck) {
      tone = "danger";
    } else if (stage === "queued" && lateMinutes != null && lateMinutes > 5) {
      tone = "warning";
    }

    return {
      id: ticket.id,
      code: ticket.ticketNumber,
      stage,
      tone,
      truckName: truck?.truckNumber ?? null,
      truckId: ticket.truckId,
      quantityYd: ticket.quantityYd,
      outcomeType,
      responsibility,
      metricLabel,
    };
  }

  function mapOrder(order: Order): DispatchOrderViewModel {
    const mix = mixMap.get(order.mixId);
    const plant = plantMap.get(order.plantId);
    const rawOrderTickets = ticketsByOrderMap.get(order.id) ?? [];
    const orderTickets = rawOrderTickets.map(mapTicket);
    const pipeline = getDispatchPipelineSummary(order, rawOrderTickets, tz);
    const { dispatchState, dispatchBlockReason } = getDispatchOrderState(order, pipeline);

    // Derive order tone from ticket tones
    let tone: UiTone = "success";
    if (orderTickets.some((t) => t.tone === "danger")) tone = "danger";
    else if (orderTickets.some((t) => t.tone === "warning")) tone = "warning";
    else if (orderTickets.length === 0) tone = "neutral";

    return {
      id: order.id,
      code: order.orderNumber,
      orderType: order.orderType,
      mixDescription: mix ? `${mix.code} — ${mix.name}` : "Unknown mix",
      windowLabel: order.requestedTime ? formatTime(order.requestedTime, tz) : "—",
      totalYd: order.quantityOrdered,
      deliveredYd: order.quantityDelivered,
      plantName: plant?.name ?? "Unknown",
      plantId: order.plantId,
      tone,
      releasedAt: order.releasedAt,
      heldAt: order.heldAt,
      remainingYd: pipeline.quantityRemaining,
      inPipelineYd: pipeline.quantityInPipeline,
      dispatchState,
      dispatchBlockReason,
      nextLoad: pipeline.nextLoad,
      tickets: orderTickets,
    };
  }

  function mapQueueTicket(ticket: Ticket): DispatchQueueTicketViewModel {
    const order = orderMap.get(ticket.orderId);
    const customer = order ? customerMap.get(order.customerId) : null;
    const job = order?.jobId ? jobMap.get(order.jobId) : null;
    const mix = mixMap.get(ticket.mixId);
    const plant = plantMap.get(ticket.plantId);
    const truck = ticket.truckId ? truckMap.get(ticket.truckId) : null;
    const driver = ticket.driverId ? workerMap.get(ticket.driverId) : null;
    const lateMinutes = getTicketLateMinutes(ticket, new Date());
    const needsTruck = isTicketNeedingTruck(ticket);

    let tone: UiTone = "neutral";
    if (needsTruck) tone = "danger";
    else if (lateMinutes != null && lateMinutes > 5) tone = "warning";
    else if (ticket.status === "assigned" || ticket.status === "scheduled") tone = "info";

    return {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      orderId: ticket.orderId,
      orderNumber: order?.orderNumber ?? null,
      status: ticket.status,
      statusLabel: STAGE_LABEL[STATUS_TO_STAGE[ticket.status] ?? "queued"],
      loadLabel: formatTicketLoadLabel(ticket.loadNumber, ticket.totalLoads),
      quantityYd: ticket.quantityYd,
      quantityUnit: ticket.quantityUnit,
      customerName: customer?.name ?? null,
      jobCode: job?.code ?? null,
      mixName: mix ? `${mix.code} — ${mix.name}` : null,
      plantId: plant?.id ?? null,
      plantName: plant?.name ?? null,
      truckId: ticket.truckId,
      truckNumber: truck?.truckNumber ?? null,
      driverId: ticket.driverId,
      driverName: driver ? `${driver.firstName} ${driver.lastName}` : null,
      drumTimeMin: ticket.batchEndTime
        ? Math.max(0, Math.round((Date.now() - new Date(ticket.batchEndTime).getTime()) / 60_000))
        : null,
      scheduledTime: ticket.scheduledTime ? new Date(ticket.scheduledTime) : null,
      scheduledTimeLabel: ticket.scheduledTime ? formatTime(ticket.scheduledTime, tz) : null,
      lateMinutes,
      needsTruck,
      tone,
    };
  }

  // ── Dispatch jobs (grouped by job) ───────────────────────────────────

  const dispatchJobs = useMemo((): DispatchJobViewModel[] => {
    // Server already filters by deliveryDate; exclude cancelled/invoiced but keep completed
    const todayOrders = ((ordersQuery.data ?? []) as Order[]).filter(
      (o) => o.status !== "cancelled" && o.status !== "invoiced",
    );

    // Group by jobId
    const byJob = new Map<string, Order[]>();
    for (const order of todayOrders) {
      const key = order.jobId ?? "__unassigned__";
      const arr = byJob.get(key);
      if (arr) arr.push(order);
      else byJob.set(key, [order]);
    }

    const jobs: DispatchJobViewModel[] = [];
    const now = Date.now();

    for (const [jobId, orders] of byJob) {
      const job = jobMap.get(jobId);
      const customer = job?.customerId ? customerMap.get(job.customerId) : null;
      const baseId = jobId === "__unassigned__" ? `unassigned-${orders[0].id}` : jobId;
      const baseFields = {
        code: job?.code ?? "Unassigned",
        customerName: customer?.name ?? "Unknown",
        siteAddress: job ? (formatAddress(job.siteAddress) ?? "—") : "—",
      };

      // Split orders into active vs completed so completed orders always
      // appear in the Completed section even when the job has other active orders
      const completedOrders = orders.filter((o) => o.status === "completed");
      const activeOrders = orders.filter((o) => o.status !== "completed");

      // ── Completed entry ───────────────────────────────────────────
      if (completedOrders.length > 0) {
        const mappedCompleted = completedOrders.map(mapOrder);
        const completedTickets = mappedCompleted.flatMap((order) => order.tickets);
        const completedHasDanger = completedTickets.some((ticket) => ticket.tone === "danger");
        const completedHasWarning = completedTickets.some((ticket) => ticket.tone === "warning");
        jobs.push({
          ...baseFields,
          id: activeOrders.length > 0 ? `${baseId}__completed` : baseId,
          priority: completedHasDanger ? "danger" : completedHasWarning ? "warning" : "success",
          stageLabel: completedHasDanger || completedHasWarning
            ? "Completed with exception"
            : "Completed",
          orders: mappedCompleted,
          suggestions: [],
          timeGroup: "completed",
        });
      }

      // ── Active entry ──────────────────────────────────────────────
      if (activeOrders.length > 0) {
        const mappedActive = activeOrders.map(mapOrder);
        const allOrderTickets = mappedActive.flatMap((o) => o.tickets);

        // Time group: based on earliest requested time
        const earliestTime = activeOrders.reduce((min, o) => {
          if (!o.requestedTime) return min;
          const t = new Date(o.requestedTime).getTime();
          return t < min ? t : min;
        }, Infinity);

        let timeGroup: DispatchTimeGroup;
        if (earliestTime <= now) {
          timeGroup = "now";
        } else if (earliestTime <= now + 3600_000) {
          timeGroup = "next_hour";
        } else {
          timeGroup = "later";
        }

        // Priority + stage label
        const hasDanger = allOrderTickets.some((t) => t.tone === "danger");
        const hasWarning = allOrderTickets.some((t) => t.tone === "warning");
        const hasActive = allOrderTickets.some(
          (t) => t.stage !== "queued" && t.stage !== "complete",
        );

        // Collect specific problem tickets for reason strings
        const needsTruckTickets = allOrderTickets.filter((t) => t.stage === "queued" && t.tone === "danger");
        const lateTickets = allOrderTickets.filter((t) => t.stage === "queued" && t.tone === "warning");

        let priority: UiTone;
        let stageLabel: string;
        let stageReason: string | undefined;
        if (hasDanger) {
          priority = "danger";
          if (needsTruckTickets.length > 0) {
            stageLabel = "Needs truck";
            const codes = needsTruckTickets.map((t) => t.code).join(", ");
            stageReason = needsTruckTickets.length === 1
              ? `${codes} has no truck assigned`
              : `${codes} have no truck assigned`;
          } else {
            stageLabel = "Overdue";
            stageReason = "Dispatched loads are significantly behind schedule";
          }
        } else if (hasWarning) {
          priority = "warning";
          stageLabel = "Running late";
          if (lateTickets.length > 0) {
            const details = lateTickets.map((t) => {
              const raw = activeOrders.flatMap((o) => ticketsByOrderMap.get(o.id) ?? [])
                .find((rt) => rt.id === t.id);
              if (raw?.scheduledTime) {
                const minLate = Math.round((now - new Date(raw.scheduledTime).getTime()) / 60_000);
                return `${t.code} ${minLate}min past scheduled`;
              }
              return t.code;
            });
            stageReason = details.join(", ");
          }
        } else if (hasActive) {
          priority = "info";
          stageLabel = "In progress";
        } else if (allOrderTickets.length === 0) {
          priority = "neutral";
          stageLabel = "Not started";
        } else if (timeGroup === "later") {
          priority = "neutral";
          stageLabel = "Scheduled";
        } else {
          priority = "success";
          stageLabel = "On track";
        }

        // Urgency label for danger/warning
        let urgencyLabel: string | undefined;
        if (priority === "danger" || priority === "warning") {
          const overdueTimes = allOrderTickets
            .filter((t) => t.stage === "queued" && t.tone !== "success" && t.tone !== "neutral")
            .map((t) => {
              const raw = activeOrders.flatMap((o) => ticketsByOrderMap.get(o.id) ?? [])
                .find((rt) => rt.id === t.id);
              return raw?.scheduledTime ? new Date(raw.scheduledTime).getTime() : null;
            })
            .filter(Boolean) as number[];

          if (overdueTimes.length > 0) {
            const mostUrgent = Math.min(...overdueTimes);
            const minAway = Math.max(0, Math.round((mostUrgent - now) / 60_000));
            urgencyLabel = minAway === 0 ? "Now" : `${minAway} min`;
          }
        }

        jobs.push({
          ...baseFields,
          id: baseId,
          priority,
          stageLabel,
          stageReason,
          urgencyLabel,
          orders: mappedActive,
          suggestions: [],
          timeGroup,
        });
      }
    }

    // Sort: danger first, then warning, then by time group order; completed always last
    const priorityWeight: Record<string, number> = { danger: 0, warning: 1, info: 2, success: 3, neutral: 4 };
    const timeGroupWeight: Record<string, number> = { now: 0, next_hour: 1, later: 2, completed: 3 };
    jobs.sort((a, b) => {
      const tw = (timeGroupWeight[a.timeGroup] ?? 2) - (timeGroupWeight[b.timeGroup] ?? 2);
      if (tw !== 0) return tw;
      return (priorityWeight[a.priority] ?? 4) - (priorityWeight[b.priority] ?? 4);
    });

    return jobs;
  }, [ordersQuery.data, jobMap, customerMap, mixMap, plantMap, ticketsByOrderMap, truckMap, tz]);

  const needsTruckQueue = useMemo((): DispatchQueueTicketViewModel[] => {
    return allTickets
      .filter((ticket) => isTicketNeedingTruck(ticket))
      .map(mapQueueTicket)
      .sort((a, b) => {
        const lateDelta = (b.lateMinutes ?? 0) - (a.lateMinutes ?? 0);
        if (lateDelta !== 0) return lateDelta;
        const aTime = a.scheduledTime ? a.scheduledTime.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.scheduledTime ? b.scheduledTime.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
  }, [allTickets, orderMap, customerMap, jobMap, mixMap, plantMap, truckMap, workerMap, tz]);

  const lateOrNextQueue = useMemo((): DispatchQueueTicketViewModel[] => {
    return allTickets
      .filter((ticket) => (ticket.status === "scheduled" || ticket.status === "assigned") && !isTicketNeedingTruck(ticket))
      .map(mapQueueTicket)
      .sort((a, b) => {
        const aTime = a.scheduledTime ? a.scheduledTime.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.scheduledTime ? b.scheduledTime.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
  }, [allTickets, orderMap, customerMap, jobMap, mixMap, plantMap, truckMap, workerMap, tz]);

  const needsLoadsOrders = useMemo((): DispatchNeedsLoadsOrderViewModel[] => {
    const todayOrders = ((ordersQuery.data ?? []) as Order[]).filter(
      (order) => !TERMINAL_ORDER_STATUSES.has(order.status),
    );
    const priorityWeight: Record<Order["priority"], number> = {
      hot_load: 0,
      rush: 1,
      normal: 2,
    };

    const results = todayOrders.flatMap((order) => {
      const pipeline = getDispatchPipelineSummary(order, ticketsByOrderMap.get(order.id) ?? [], tz);
      if (pipeline.quantityRemaining <= 0) return [];

      const customer = customerMap.get(order.customerId);
      const job = order.jobId ? jobMap.get(order.jobId) : null;
      const mix = mixMap.get(order.mixId);
      const plant = plantMap.get(order.plantId);
      const { dispatchState, dispatchBlockReason } = getDispatchOrderState(order, pipeline);

      return [{
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: customer?.name ?? "Unknown",
        jobCode: job?.code ?? null,
        quantityOrdered: order.quantityOrdered,
        quantityDelivered: order.quantityDelivered,
        quantityInPipeline: pipeline.quantityInPipeline,
        quantityRemaining: pipeline.quantityRemaining,
        quantityUnit: order.quantityUnit,
        requestedTime: new Date(order.requestedTime),
        requestedTimeLabel: formatTime(order.requestedTime, tz),
        priority: order.priority,
        mixName: mix ? `${mix.code} — ${mix.name}` : null,
        plantId: order.plantId,
        plantName: plant?.name ?? "Unknown",
        dispatchState,
        dispatchBlockReason,
        nextLoad: pipeline.nextLoad,
      }];
    });

    results.sort((a, b) => {
      const priorityDelta = (priorityWeight[a.priority] ?? 2) - (priorityWeight[b.priority] ?? 2);
      if (priorityDelta !== 0) return priorityDelta;
      return a.requestedTime.getTime() - b.requestedTime.getTime();
    });

    return results;
  }, [ordersQuery.data, ticketsByOrderMap, customerMap, jobMap, mixMap, plantMap, tz]);

  // ── Fleet sidebar ────────────────────────────────────────────────────

  const fleetSidebar = useMemo((): FleetSidebarTruckViewModel[] => {
    return ((trucksQuery.data ?? []) as Truck[]).map((truck) => {
      const resolvedDriverId = truck.driverId ?? null;
      const driver = resolvedDriverId ? workerMap.get(resolvedDriverId) : null;
      const stage = TRUCK_STATUS_TO_STAGE[truck.status] ?? "idle";
      const tone = STAGE_TONE[stage];
      const statusLabel = STAGE_LABEL[stage];
      const plant = (truck.currentPlantId ? plantMap.get(truck.currentPlantId) : null)
        ?? plantMap.get(truck.homePlantId)
        ?? null;

      // Resolve assigned job code: truck → currentTicket → order → job
      let assignedJobCode: string | null = null;
      const homePlant = plantMap.get(truck.homePlantId);
      let assignedPlantId: string | null = null;
      let assignedPlantName: string | null = null;
      let currentTicketCode: string | null = null;
      let destinationLabel: string | null = null;
      let destinationAddressLabel: string | null = null;
      let destinationLat: number | null = null;
      let destinationLng: number | null = null;
      if (truck.currentTicketId) {
        const ticket = ticketMap.get(truck.currentTicketId);
        if (ticket) {
          currentTicketCode = ticket.ticketNumber;
          const order = orderMap.get(ticket.orderId);
          assignedPlantId = order?.plantId ?? null;
          assignedPlantName = order?.plantId ? (plantMap.get(order.plantId)?.name ?? null) : null;
          if (order?.jobId) {
            const job = jobMap.get(order.jobId);
            assignedJobCode = job?.code ?? null;
            destinationLabel = job?.code ?? job?.name ?? null;
            destinationAddressLabel = job ? (formatAddress(job.siteAddress) ?? job.name) : null;
            destinationLat = job?.lat ?? null;
            destinationLng = job?.lng ?? null;
          }
        }
      }

      // Metric label
      let metricLabel: string;
      if (stage === "idle" || stage === "at_plant") {
        if (truck.lastDispatchUpdate) {
          const min = Math.round((Date.now() - new Date(truck.lastDispatchUpdate).getTime()) / 60_000);
          metricLabel = `${min}m idle`;
        } else {
          metricLabel = "Idle";
        }
      } else if (stage === "down") {
        metricLabel = "Down";
      } else {
        metricLabel = STAGE_TONE[stage] ? capitalize(stage.replace("_", " ")) : "";
      }

      const dotWarning = truck.driverHoursRemaining != null && truck.driverHoursRemaining < 2;
      const locationLabel = describeTruckLocation(stage, {
        plantLabel: plant?.name ?? null,
        assignedJobCode,
      });
      const speedLabel = truck.speed > 0 ? `${Math.round(truck.speed)} mph` : "Stopped";

      return {
        id: truck.id,
        name: truck.truckNumber,
        driverInitial: driver?.initials ?? "—",
        driverName: driver ? `${driver.initials} ${driver.lastName}` : null,
        driverId: resolvedDriverId,
        stage,
        tone,
        statusLabel,
        assignedJobCode,
        homePlantId: truck.homePlantId,
        homePlantName: homePlant?.name ?? "Unknown",
        assignedPlantId,
        assignedPlantName,
        currentTicketCode,
        locationLabel,
        metricLabel,
        speedLabel,
        lastGpsUpdateLabel: formatLastUpdate(truck.lastGpsUpdate),
        lat: truck.lat,
        lng: truck.lng,
        heading: truck.heading,
        plantLabel: plant?.name ?? null,
        plantLat: plant?.lat ?? null,
        plantLng: plant?.lng ?? null,
        destinationLabel,
        destinationAddressLabel,
        destinationLat,
        destinationLng,
        dotWarning,
      };
    });
  }, [trucksQuery.data, workerMap, ticketMap, orderMap, jobMap, plantMap]);

  // ── Fleet summary ────────────────────────────────────────────────────

  const fleetSidebarSummary = useMemo((): FleetSidebarSummaryViewModel => {
    const trucks = fleetSidebar;
    return {
      total: trucks.length,
      active: trucks.filter((t) => t.stage !== "idle" && t.stage !== "down" && t.stage !== "at_plant").length,
      idle: trucks.filter((t) => t.stage === "idle" || t.stage === "at_plant").length,
      down: trucks.filter((t) => t.stage === "down").length,
      dotWarningCount: trucks.filter((t) => t.dotWarning).length,
    };
  }, [fleetSidebar]);

  // ── Available drivers (for fleet sidebar picker) ─────────────────────

  const availableDrivers = useMemo(() => {
    const allDrivers = ((workersQuery.data ?? []) as Worker[]).filter(
      (w) => w.workerType === "driver" && w.status === "active",
    );
    const allTrucks = (trucksQuery.data ?? []) as Truck[];
    // Build driver→truck lookup using driverId
    const driverToTruck = new Map<string, Truck>();
    for (const t of allTrucks) {
      if (t.driverId) driverToTruck.set(t.driverId, t);
    }
    return allDrivers.map((d) => {
      const truck = driverToTruck.get(d.id);
      const stage = truck ? (TRUCK_STATUS_TO_STAGE[truck.status] ?? "idle") : null;
      const isActive = stage != null && !REASSIGNABLE_STAGES.has(stage);
      return {
        id: d.id,
        name: `${d.firstName} ${d.lastName}`,
        initials: d.initials,
        assigned: !!truck,
        assignedTruckName: truck?.truckNumber ?? null,
        /** True when driver is on an active truck (loading, en_route, etc.) — cannot reassign */
        locked: isActive,
      };
    });
  }, [workersQuery.data, trucksQuery.data]);

  // ── Assign driver mutation ──────────────────────────────────────────

  const updateTruckMut = trpc.truck.update.useMutation({
    onSuccess: () => {
      utils.truck.listLive.invalidate();
      utils.truck.list.invalidate();
      // Driver assignment may auto-promote scheduled tickets to assigned
      utils.ticket.invalidate();
      utils.order.invalidate();
    },
    onError: (err) => toast.error(err.message ?? "Failed to assign driver."),
  });

  const assignDriver = useCallback(
    async (truckId: string, driverId: string | null) => {
      const allTrucks = (trucksQuery.data ?? []) as Truck[];
      const targetTruck = truckMap.get(truckId);

      // Guard: target truck must be idle, at_plant, or down
      if (targetTruck) {
        const targetStage = TRUCK_STATUS_TO_STAGE[targetTruck.status] ?? "idle";
        if (!REASSIGNABLE_STAGES.has(targetStage)) {
          toast.error(`Cannot reassign driver — ${targetTruck.truckNumber} is ${targetStage.replace("_", " ")}.`);
          return;
        }
      }

      // Guard: if driver is already on an active truck, block
      if (driverId) {
        const oldTruck = allTrucks.find(
          (t) => t.driverId === driverId && t.id !== truckId,
        );
        if (oldTruck) {
          const oldStage = TRUCK_STATUS_TO_STAGE[oldTruck.status] ?? "idle";
          if (!REASSIGNABLE_STAGES.has(oldStage)) {
            const driverW = workerMap.get(driverId);
            toast.error(
              `${driverW?.firstName ?? "Driver"} is actively on ${oldTruck.truckNumber} (${oldStage.replace("_", " ")}). Cannot reassign.`,
            );
            return;
          }
          // Auto-unassign from the old idle/at_plant/down truck
          await updateTruckMut.mutateAsync({ truckId: oldTruck.id, driverId: null });
        }
      }

      await updateTruckMut.mutateAsync({ truckId, driverId });
      const driver = driverId ? workerMap.get(driverId) : null;
      if (driver && targetTruck) {
        toast.success(`${driver.firstName} ${driver.lastName} → ${targetTruck.truckNumber}`);
      } else if (!driverId && targetTruck) {
        toast.success(`Driver removed from ${targetTruck.truckNumber}`);
      }
    },
    [updateTruckMut, workerMap, truckMap, trucksQuery.data],
  );

  // ── Plant capacity ───────────────────────────────────────────────────

  const plantCapacity = useMemo((): PlantCapacityViewModel[] => {
    const plants = plantsQuery.data ?? [];
    const now = new Date();

    return plants.map((plant) => {
      // Derive operating hours from plant config, default 5 AM–5 PM
      const startHour = plant.operatingHoursStart
        ? parseInt(plant.operatingHoursStart.split(":")[0], 10)
        : 5;
      const endHour = plant.operatingHoursEnd
        ? parseInt(plant.operatingHoursEnd.split(":")[0], 10)
        : 17;

      // Resolve the current hour in the plant's timezone
      const tz = plant.timezone ?? undefined;
      const currentHourInPlantTz = parseInt(
        new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: tz }).format(now),
        10,
      );

      // Show current hour + next 2 hours (3 slots, clamped to operating window).
      // If past operating hours, show the last 3 hours of the day.
      let windowStart: number;
      if (currentHourInPlantTz >= endHour) {
        windowStart = Math.max(endHour - 3, startHour);
      } else if (currentHourInPlantTz < startHour) {
        windowStart = startHour;
      } else {
        windowStart = currentHourInPlantTz;
      }
      const slotHours: number[] = [];
      for (let h = windowStart; h < Math.min(windowStart + 3, endHour); h++) slotHours.push(h);

      // Build a timezone-aware hour extractor for ticket scheduledTime
      const hourFormatter = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: tz,
      });

      // Count tickets per hour slot for this plant
      const plantTickets = allTickets.filter((t) =>
        t.plantId === plant.id && ACTIVE_TICKET_STATUSES.has(t.status),
      );

      const capacity = Math.max(plant.batchLaneCount * 2, 1); // 2 loads per lane per hour, min 1

      const slots: PlantCapacitySlotViewModel[] = slotHours.map((hour) => {
        const loadCount = plantTickets.filter((t) => {
          if (!t.scheduledTime) return false;
          const ticketHour = parseInt(hourFormatter.format(new Date(t.scheduledTime)), 10);
          return ticketHour === hour;
        }).length;

        let level: "available" | "near_capacity" | "over_committed";
        let tone: UiTone;
        if (loadCount > capacity) {
          level = "over_committed";
          tone = "danger";
        } else if (loadCount >= capacity * 0.8) {
          level = "near_capacity";
          tone = "warning";
        } else {
          level = "available";
          tone = "success";
        }

        const ampm = hour >= 12 ? "PM" : "AM";
        const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;

        return {
          hourLabel: `${displayHour} ${ampm}`,
          loadCount,
          capacity,
          level,
          tone,
          isCurrent: hour === currentHourInPlantTz,
        };
      });

      return {
        plantId: plant.id,
        plantName: plant.name,
        slots,
      };
    });
  }, [plantsQuery.data, allTickets]);

  // ── Dispatch load (drag-and-drop) ──────────────────────────────────

  const dispatchLoad = useCallback(
    async ({
      orderId,
      truckId,
      scheduledTime,
      driverId,
    }: {
      orderId: string;
      truckId: string;
      scheduledTime?: Date;
      driverId?: string | null;
    }) => {
      const order = orderMap.get(orderId);
      if (!order) { toast.error("Order not found."); return false; }

      const truck = truckMap.get(truckId);
      if (!truck) { toast.error("Truck not found."); return false; }

      const existingTickets = ticketsByOrderMap.get(orderId) ?? [];
      const pipeline = getDispatchPipelineSummary(order, existingTickets, tz);
      const readiness = getDispatchOrderState(order, pipeline);
      if (readiness.dispatchState !== "ready" || !pipeline.nextLoad) {
        toast.error(readiness.dispatchBlockReason ?? "This order cannot be dispatched right now.");
        return false;
      }
      const nextLoad = pipeline.nextLoad;
      const finalScheduledTime = scheduledTime ?? nextLoad.scheduledTime;

      await createTicketMut.mutateAsync({
        orderId: order.id,
        customerId: order.customerId,
        jobId: order.jobId ?? undefined,
        plantId: order.plantId,
        truckId,
        driverId: driverId ?? undefined,
        mixId: order.mixId,
        loadNumber: nextLoad.loadNumber,
        totalLoads: nextLoad.totalLoads,
        quantityYd: nextLoad.quantityYd,
        quantityOrdered: order.quantityOrdered,
        quantityUnit: order.quantityUnit,
        scheduledTime: finalScheduledTime,
        createdBy: "manual",
      });

      toast.success(
        `${truck.truckNumber} dispatched to ${order.orderNumber} load ${nextLoad.loadLabel}`,
      );
      return true;
    },
    [orderMap, truckMap, ticketsByOrderMap, createTicketMut, tz],
  );

  // ── Return ───────────────────────────────────────────────────────────

  return {
    dispatchJobs,
    needsTruckQueue,
    lateOrNextQueue,
    needsLoadsOrders,
    fleetSidebar,
    fleetSidebarSummary,
    plantCapacity,
    timezone: tz,
    plants: (plantsQuery.data ?? []) as Plant[],
    isLoading:
      tenantSettingsLoading ||
      ordersQuery.isLoading || ticketsQuery.isLoading || trucksQuery.isLoading,
    error: ordersQuery.error || ticketsQuery.error || trucksQuery.error,
    dispatchLoad,
    isDispatching: createTicketMut.isPending,
    availableDrivers,
    assignDriver,
    isAssigningDriver: updateTruckMut.isPending,
    releaseOrder: async (orderId: string) => {
      await releaseMut.mutateAsync({ orderId });
      toast.success("Will-call order released.");
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function describeTruckLocation(
  stage: TicketStage | "idle" | "down",
  {
    plantLabel,
    assignedJobCode,
  }: {
    plantLabel: string | null;
    assignedJobCode: string | null;
  },
): string {
  if (stage === "down") return "Out of service";
  if (stage === "idle") return plantLabel ? `Staged at ${plantLabel}` : "Awaiting assignment";
  if (stage === "at_plant" || stage === "loading") return plantLabel ? `At ${plantLabel}` : "At plant";
  if (stage === "in_transit") return assignedJobCode ? `En route to ${assignedJobCode}` : "En route";
  if (stage === "at_site" || stage === "pouring") return assignedJobCode ? `On site for ${assignedJobCode}` : "At site";
  if (stage === "returning") return plantLabel ? `Returning to ${plantLabel}` : "Returning to plant";
  return assignedJobCode ? `Assigned to ${assignedJobCode}` : "Ready";
}
