import type {
  Additive, Customer, Extra, Mix, OrderLine, Plant, OrderCreateInput, OrderUpdateInput,
  OrderListViewModel, Project,
} from "@dcop/types";
import { useMemo } from "react";

import { trpc } from "@/lib/trpc";
import { localDateStr, offsetDateStr } from "@/lib/format";
import { mapOrderToViewModel } from "@/lib/order-mappers";
import { useTenantSettings } from "@/hooks/use-tenant-settings";

const REF_STALE_TIME = 5 * 60 * 1000; // 5 min for reference data

/* ------------------------------------------------------------------ */
/*  Date range presets (timezone-aware)                                */
/* ------------------------------------------------------------------ */

export type DateRangePreset = "yesterday" | "today" | "tomorrow" | "this_week" | "next_3_days";

/**
 * Compute a date range for a given preset, using the tenant's IANA timezone
 * (e.g. "America/Chicago") so "today" always means the plant's calendar day.
 */
export function getPresetRange(
  preset: DateRangePreset,
  timezone?: string | null,
): { startDate: string; endDate: string } {
  switch (preset) {
    case "yesterday":
      return { startDate: offsetDateStr(-1, timezone), endDate: offsetDateStr(-1, timezone) };
    case "today":
      return { startDate: localDateStr(timezone), endDate: localDateStr(timezone) };
    case "tomorrow":
      return { startDate: offsetDateStr(1, timezone), endDate: offsetDateStr(1, timezone) };
    case "this_week": {
      // Monday through Sunday of the current week in the tenant timezone
      const todayParts = localDateStr(timezone).split("-").map(Number);
      const today = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]);
      const day = today.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      const monday = new Date(today);
      monday.setDate(today.getDate() + mondayOffset);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const fmt = (d: Date) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${dd}`;
      };
      return { startDate: fmt(monday), endDate: fmt(sunday) };
    }
    case "next_3_days":
      return { startDate: localDateStr(timezone), endDate: offsetDateStr(2, timezone) };
  }
}

/* ------------------------------------------------------------------ */
/*  Hook — used by Queue tab (date-scoped with server ticket counts)   */
/* ------------------------------------------------------------------ */

export function useQueueOrders(startDate: string, endDate: string) {
  const utils = trpc.useUtils();

  // Tenant timezone for display formatting
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;

  // Primary query: orders + ticket counts for the date range
  const queueQuery = trpc.order.listByDateRangeWithCounts.useQuery({ startDate, endDate });
  const orderIds = useMemo(
    () => (queueQuery.data?.orders ?? []).map((order) => order.id),
    [queueQuery.data?.orders],
  );
  const orderLinesQuery = trpc.order.listLinesByOrderIds.useQuery(
    { orderIds },
    { enabled: orderIds.length > 0 },
  );

  // Reference data with long staleTime (cached across tabs)
  const customersQuery = trpc.customer.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const projectsQuery = trpc.project.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  // Mutations — invalidate all order queries so both queue and search stay in sync
  const onSuccess = () => utils.order.invalidate();
  const createMut = trpc.order.create.useMutation({ onSuccess });
  const updateMut = trpc.order.update.useMutation({ onSuccess });
  const cancelMut = trpc.order.cancel.useMutation({ onSuccess });
  const holdMut = trpc.order.hold.useMutation({ onSuccess });
  const resumeMut = trpc.order.resume.useMutation({ onSuccess });
  const releaseMut = trpc.order.release.useMutation({ onSuccess });
  const deleteMut = trpc.order.delete.useMutation({ onSuccess });

  // Lookup maps (memoized)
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

  const mixLookup = useMemo(() => {
    const map = new Map<string, Mix>();
    for (const m of mixesQuery.data ?? []) map.set(m.id, m);
    return map;
  }, [mixesQuery.data]);

  const additiveLookup = useMemo(() => {
    const map = new Map<string, Additive>();
    for (const a of additivesQuery.data ?? []) map.set(a.id, a);
    return map;
  }, [additivesQuery.data]);

  const plantLookup = useMemo(() => {
    const map = new Map<string, Plant>();
    for (const p of plantsQuery.data ?? []) map.set(p.id, p);
    return map;
  }, [plantsQuery.data]);

  const extraLookup = useMemo(() => {
    const map = new Map<string, Extra>();
    for (const e of extrasQuery.data ?? []) map.set(e.id, e);
    return map;
  }, [extrasQuery.data]);

  const linesByOrderId = useMemo(() => {
    const map = new Map<string, OrderLine[]>();
    for (const line of orderLinesQuery.data ?? []) {
      const lines = map.get(line.orderId);
      if (lines) lines.push(line);
      else map.set(line.orderId, [line]);
    }
    return map;
  }, [orderLinesQuery.data]);

  // Ticket counts come from the server — no separate query needed
  const ticketCounts = queueQuery.data?.ticketCounts ?? {};

  // Map to view models
  const orders: OrderListViewModel[] = useMemo(() =>
    (queueQuery.data?.orders ?? []).map((o) =>
      mapOrderToViewModel(
        o,
        customerLookup,
        projectLookup,
        mixLookup,
        additiveLookup,
        ticketCounts,
        tz,
        plantLookup,
        linesByOrderId.get(o.id) ?? [],
        extraLookup,
      ),
    ),
    [
      queueQuery.data?.orders, customerLookup, projectLookup, mixLookup, additiveLookup,
      ticketCounts, tz, plantLookup, linesByOrderId, extraLookup,
    ],
  );

  return {
    orders,
    customers: customersQuery.data ?? [],
    projects: projectsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
    plants: plantsQuery.data ?? [],
    isLoading:
      queueQuery.isLoading || orderLinesQuery.isLoading || customersQuery.isLoading || projectsQuery.isLoading ||
      mixesQuery.isLoading || additivesQuery.isLoading || plantsQuery.isLoading,
    error:
      queueQuery.error || orderLinesQuery.error || customersQuery.error || projectsQuery.error ||
      mixesQuery.error || additivesQuery.error || plantsQuery.error,
    addOrder: (input: OrderCreateInput) => createMut.mutateAsync(input),
    updateOrder: (orderId: string, input: OrderUpdateInput) =>
      updateMut.mutateAsync({ orderId, ...input }),
    cancelOrder: (orderId: string, reason: string) =>
      cancelMut.mutateAsync({ orderId, reason }),
    holdOrder: (orderId: string, reason: string) =>
      holdMut.mutateAsync({ orderId, reason }),
    resumeOrder: (orderId: string) =>
      resumeMut.mutateAsync({ orderId }),
    releaseOrder: (orderId: string) =>
      releaseMut.mutateAsync({ orderId }),
    deleteOrder: (orderId: string) =>
      deleteMut.mutateAsync({ orderId }),
  };
}
