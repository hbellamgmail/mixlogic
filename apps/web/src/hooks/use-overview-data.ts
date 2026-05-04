import type {
  AttentionItemViewModel,
  CopilotStatusViewModel,
  CopilotSuggestion,
  DispatchProjectViewModel,
  EnrichedMetricViewModel,
  FleetPulseSegment,
  FleetSummaryViewModel,
  Order,
  Plant,
  PlantMiniViewModel,
  ShiftContextViewModel,
  Ticket,
  Truck,
  UiTone,
} from "@dcop/types";
import { useMemo } from "react";

import { getDispatchToday, getTicketLateMinutes, isTicketNeedingTruck } from "@/lib/dispatch/dispatch-selectors";
import { datetimeLocalToUtc, formatLastUpdate, localDateStr } from "@/lib/format";
import { trpc } from "@/lib/trpc";

import { useDispatchProjects } from "./use-dispatch-projects";

const HOT_STALE_TIME = 2_000;
const REF_STALE_TIME = 5 * 60_000;
const COPILOT_REFETCH_INTERVAL = 15_000;

const ACTIVE_TICKET_STATUSES = new Set([
  "scheduled",
  "assigned",
  "batching",
  "loaded",
  "in_transit",
  "at_site",
  "pouring",
  "returning",
]);

const FLEET_SEGMENTS: Array<{
  status: FleetPulseSegment["status"];
  label: string;
  tone: UiTone;
}> = [
  { status: "en_route", label: "En route", tone: "info" },
  { status: "loading", label: "Loading", tone: "success" },
  { status: "at_plant", label: "At plant", tone: "neutral" },
  { status: "idle", label: "Idle", tone: "warning" },
  { status: "down", label: "Down", tone: "danger" },
];

function getGreeting(timezone?: string | null): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hour12: false,
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(new Date()),
  );

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatOverviewDate(timezone?: string | null): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seenIds = new Set<string>();
  return items.filter((item) => {
    if (seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  });
}

function getPlantTone(plant: Plant): UiTone {
  if (plant.status === "offline" || plant.status === "maintenance") return "danger";
  if (plant.batchQueueCount > 5) return "warning";
  if (plant.batchQueueCount <= 2) return "info";
  return "success";
}

function getSuggestionTone(severity: CopilotSuggestion["severity"]): UiTone {
  if (severity === "critical") return "danger";
  if (severity === "warning") return "warning";
  return "info";
}

function getToneRank(tone: UiTone): number {
  switch (tone) {
    case "danger":
      return 0;
    case "warning":
      return 1;
    case "info":
      return 2;
    case "success":
      return 3;
    default:
      return 4;
  }
}

function getLatestDate(dates: Array<Date | null | undefined>): Date | null {
  let latest: Date | null = null;
  for (const date of dates) {
    if (!date) continue;
    if (!latest || date.getTime() > latest.getTime()) {
      latest = date;
    }
  }
  return latest;
}

function formatShiftCloseLabel(plants: Plant[], timezone?: string | null): string {
  const closeTimes = plants
    .map((plant) => plant.operatingHoursEnd)
    .filter((value): value is string => !!value)
    .sort();

  const latestClose = closeTimes.at(-1);
  if (!latestClose) return "Live shift status";

  const today = localDateStr(timezone);
  const closeAt = datetimeLocalToUtc(`${today}T${latestClose}`, timezone);
  const diffMs = closeAt.getTime() - Date.now();

  if (diffMs <= 0) return "Plant close passed";

  const totalMin = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  return `${hours}h ${minutes}m to plant close`;
}

function formatProjectAttentionTitle(project: DispatchProjectViewModel): string {
  if (project.code === "Unassigned") return project.stageLabel;
  return `${project.code} ${project.stageLabel.toLowerCase()}`;
}

export function useOverviewData() {
  const dispatch = useDispatchProjects();
  const timezone = dispatch.timezone;
  const today = useMemo(() => getDispatchToday(timezone), [timezone]);

  const tenantQuery = trpc.tenant.get.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const ordersQuery = trpc.order.listByDate.useQuery(
    { deliveryDate: today },
    { enabled: !!timezone, staleTime: HOT_STALE_TIME },
  );
  const ticketsTodayQuery = trpc.ticket.listToday.useQuery(undefined, { staleTime: HOT_STALE_TIME });
  const scheduledTicketsQuery = trpc.ticket.listByStatus.useQuery(
    { status: "scheduled" },
    { staleTime: HOT_STALE_TIME },
  );
  const liveTrucksQuery = trpc.truck.listLive.useQuery(undefined, { staleTime: HOT_STALE_TIME });
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const pendingSuggestionsQuery = trpc.copilot.pendingSuggestions.useQuery(undefined, {
    staleTime: HOT_STALE_TIME,
    refetchInterval: COPILOT_REFETCH_INTERVAL,
  });

  const orders = (ordersQuery.data ?? []) as Order[];
  const liveTrucks = (liveTrucksQuery.data ?? []) as Truck[];
  const pendingSuggestions = pendingSuggestionsQuery.data ?? [];
  const plants = (plantsQuery.data ?? []) as Plant[];

  const allTickets = useMemo(() => {
    const orderIds = new Set(orders.map((order) => order.id));
    const tickets = (ticketsTodayQuery.data ?? []) as Ticket[];
    const scheduledTickets = (scheduledTicketsQuery.data ?? []) as Ticket[];

    const extraScheduled = scheduledTickets.filter((ticket) => {
      const isTenantToday = ticket.scheduledTime
        ? getDispatchToday(timezone, ticket.scheduledTime) === today
        : false;
      return isTenantToday || orderIds.has(ticket.orderId);
    });

    return dedupeById([...tickets, ...extraScheduled]);
  }, [orders, ticketsTodayQuery.data, scheduledTicketsQuery.data, timezone, today]);

  const activeTickets = useMemo(() => (
    allTickets.filter((ticket) =>
      ACTIVE_TICKET_STATUSES.has(ticket.status) &&
      !ticket.voidedAt &&
      ticket.outcomeType == null,
    )
  ), [allTickets]);

  const remainingLoadsCount = useMemo(() => {
    const activeByOrder = new Map<string, number>();
    for (const ticket of activeTickets) {
      activeByOrder.set(ticket.orderId, (activeByOrder.get(ticket.orderId) ?? 0) + 1);
    }

    const futureLoads = orders.reduce((sum, order) => {
      if (order.status === "completed" || order.status === "cancelled" || order.status === "invoiced") {
        return sum;
      }

      const remainingYd = Math.max(0, order.quantityOrdered - order.quantityDelivered);
      if (remainingYd <= 0) return sum;

      const loadSize = Math.max(order.loadSize ?? 10, 1);
      const plannedLoads = activeByOrder.get(order.id) ?? 0;
      const totalRemainingLoads = Math.ceil(remainingYd / loadSize);
      return sum + Math.max(0, totalRemainingLoads - plannedLoads);
    }, 0);

    return activeTickets.length + futureLoads;
  }, [orders, activeTickets]);

  const atRiskTicketIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ticket of allTickets) {
      if (isTicketNeedingTruck(ticket)) {
        ids.add(ticket.id);
        continue;
      }
      const lateMinutes = getTicketLateMinutes(ticket, new Date());
      if (lateMinutes != null && lateMinutes > 5) {
        ids.add(ticket.id);
      }
    }
    return ids;
  }, [allTickets]);

  const projectCount = useMemo(() => {
    const projectKeys = new Set(
      orders.map((order) => order.projectId ?? `order:${order.id}`),
    );
    return projectKeys.size;
  }, [orders]);

  const onTimeRate = activeTickets.length === 0
    ? 100
    : Math.max(0, Math.round(((activeTickets.length - atRiskTicketIds.size) / activeTickets.length) * 100));

  const fleetSummary = useMemo((): FleetSummaryViewModel => {
    let enRoute = 0;
    let loading = 0;
    let atPlant = 0;
    let idle = 0;
    let down = 0;

    for (const truck of liveTrucks) {
      if (truck.status === "loading") loading++;
      else if (truck.status === "at_plant") atPlant++;
      else if (truck.status === "idle") idle++;
      else if (truck.status === "down") down++;
      else enRoute++;
    }

    return {
      total: liveTrucks.length,
      enRoute,
      loading,
      atPlant,
      idle,
      down,
    };
  }, [liveTrucks]);

  const fleetPulse = useMemo((): FleetPulseSegment[] => {
    const counts = {
      en_route: fleetSummary.enRoute,
      loading: fleetSummary.loading,
      at_plant: fleetSummary.atPlant,
      idle: fleetSummary.idle,
      down: fleetSummary.down,
    };

    return FLEET_SEGMENTS.map((segment) => ({
      ...segment,
      count: counts[segment.status],
    }));
  }, [fleetSummary]);

  const plantsMini = useMemo((): PlantMiniViewModel[] => (
    plants.map((plant) => ({
      id: plant.id,
      name: plant.name,
      tone: getPlantTone(plant),
      queueCount: plant.batchQueueCount,
      cementPct: Math.round(plant.cementSiloPct),
    }))
  ), [plants]);

  const enrichedMetrics = useMemo((): EnrichedMetricViewModel[] => {
    const oldestPendingSuggestion = pendingSuggestions.at(-1);

    return [
      {
        label: "Projects today",
        value: String(projectCount),
        context: `${dispatch.dispatchProjects.filter((project) => project.timeGroup !== "completed").length} active now`,
        tone: "info",
      },
      {
        label: "Active loads",
        value: String(activeTickets.length),
        context: `${fleetSummary.enRoute} off yard now`,
        tone: "info",
      },
      {
        label: "Pending approvals",
        value: String(pendingSuggestions.length),
        context: oldestPendingSuggestion
          ? `Oldest: ${formatLastUpdate(oldestPendingSuggestion.timestamp)}`
          : "No approvals waiting",
        tone: pendingSuggestions.length > 0 ? "danger" : "success",
      },
      {
        label: "On-time rate",
        value: `${onTimeRate}%`,
        context: atRiskTicketIds.size > 0 ? `${atRiskTicketIds.size} loads at risk` : "All active loads are on track",
        tone: atRiskTicketIds.size > 0 ? "warning" : "success",
      },
    ];
  }, [projectCount, dispatch.dispatchProjects, activeTickets.length, fleetSummary.enRoute, pendingSuggestions, onTimeRate, atRiskTicketIds.size]);

  const shiftContext = useMemo((): ShiftContextViewModel => ({
    greeting: getGreeting(timezone),
    dateLabel: formatOverviewDate(timezone),
    timeRemainingLabel: formatShiftCloseLabel(plants, timezone),
    loadsRemainingLabel: `${remainingLoadsCount} loads remaining`,
    tenantName: tenantQuery.data?.name ?? "ReadyMix Copilot",
  }), [timezone, plants, remainingLoadsCount, tenantQuery.data?.name]);

  const copilotStatus = useMemo((): CopilotStatusViewModel => {
    const latestSuggestion = getLatestDate(pendingSuggestions.map((suggestion) => suggestion.timestamp));
    const latestPlant = getLatestDate(plants.map((plant) => plant.lastUpdate));
    const latestTruck = getLatestDate(
      liveTrucks.flatMap((truck) => [truck.lastGpsUpdate, truck.lastDispatchUpdate]),
    );
    const lastCheck = getLatestDate([latestSuggestion, latestPlant, latestTruck]) ?? new Date();

    return {
      loadsMonitored: activeTickets.length,
      activeAlerts: pendingSuggestions.length,
      lastCheckLabel: formatLastUpdate(lastCheck),
    };
  }, [pendingSuggestions, plants, liveTrucks, activeTickets.length]);

  const attentionItems = useMemo((): AttentionItemViewModel[] => {
    const projectItems = dispatch.dispatchProjects
      .filter((project) => project.timeGroup !== "completed" && (project.priority === "danger" || project.priority === "warning"))
      .map((project) => ({
        id: `project:${project.id}`,
        tone: project.priority,
        title: formatProjectAttentionTitle(project),
        detail: project.stageReason ?? `${project.customerName} at ${project.siteAddress}`,
        source: "project" as const,
        href: "/dispatch",
        urgencyLabel: project.urgencyLabel,
      }));

    const plantItems = plants
      .map((plant) => ({ plant, tone: getPlantTone(plant) }))
      .filter(({ tone }) => tone === "danger" || tone === "warning")
      .map(({ plant, tone }) => ({
        id: `plant:${plant.id}`,
        tone,
        title: plant.status === "offline" || plant.status === "maintenance"
          ? `${plant.name} ${plant.status}`
          : `${plant.name} queue risk`,
        detail: plant.status === "offline" || plant.status === "maintenance"
          ? `${plant.name} is ${plant.status}.`
          : `${plant.batchQueueCount} trucks queued at the plant.`,
        source: "plant" as const,
        href: "/plants",
      }));

    const copilotItems = pendingSuggestions.map((suggestion) => ({
      id: `copilot:${suggestion.id}`,
      tone: getSuggestionTone(suggestion.severity),
      title: suggestion.title,
      detail: suggestion.description,
      source: "copilot" as const,
      href: "/copilot",
      urgencyLabel: formatLastUpdate(suggestion.timestamp),
    }));

    return [...projectItems, ...plantItems, ...copilotItems]
      .sort((a, b) => getToneRank(a.tone) - getToneRank(b.tone))
      .slice(0, 6);
  }, [dispatch.dispatchProjects, plants, pendingSuggestions]);

  const healthyProjectsCount = useMemo(() => (
    dispatch.dispatchProjects.filter((project) =>
      project.timeGroup !== "completed" &&
      project.priority !== "danger" &&
      project.priority !== "warning",
    ).length
  ), [dispatch.dispatchProjects]);

  const healthyPlantsCount = useMemo(() => (
    plantsMini.filter((plant) => plant.tone !== "danger" && plant.tone !== "warning").length
  ), [plantsMini]);

  return {
    shiftContext,
    fleetPulse,
    enrichedMetrics,
    copilotStatus,
    attentionItems,
    plantsMini,
    fleetSummary,
    healthyProjectsCount,
    healthyPlantsCount,
    isLoading:
      dispatch.isLoading ||
      tenantQuery.isLoading ||
      ordersQuery.isLoading ||
      ticketsTodayQuery.isLoading ||
      scheduledTicketsQuery.isLoading ||
      liveTrucksQuery.isLoading ||
      plantsQuery.isLoading ||
      pendingSuggestionsQuery.isLoading,
    error:
      dispatch.error ||
      tenantQuery.error ||
      ordersQuery.error ||
      ticketsTodayQuery.error ||
      scheduledTicketsQuery.error ||
      liveTrucksQuery.error ||
      plantsQuery.error ||
      pendingSuggestionsQuery.error,
  };
}
