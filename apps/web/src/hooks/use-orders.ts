import type {
  Additive, Customer, Extra, Mix, OrderLine, Plant, OrderCreateInput, OrderUpdateInput,
  OrderListViewModel, Project, Ticket,
} from "@dcop/types";
import { useMemo } from "react";

import { trpc } from "@/lib/trpc";
import { mapOrderToViewModel } from "@/lib/order-mappers";

const REF_STALE_TIME = 5 * 60 * 1000; // 5 min for reference data

/* ------------------------------------------------------------------ */
/*  Hook — used by Search tab (all orders)                             */
/* ------------------------------------------------------------------ */

export function useOrders() {
  const utils = trpc.useUtils();

  // Tenant timezone for display formatting
  const tenantQuery = trpc.tenant.get.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const tz = tenantQuery.data?.timezone ?? null;

  // Queries
  const ordersQuery = trpc.order.list.useQuery();
  const orderIds = useMemo(
    () => (ordersQuery.data ?? []).map((order) => order.id),
    [ordersQuery.data],
  );
  const orderLinesQuery = trpc.order.listLinesByOrderIds.useQuery(
    { orderIds },
    { enabled: orderIds.length > 0 },
  );
  const customersQuery = trpc.customer.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const projectsQuery = trpc.project.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const ticketsQuery = trpc.ticket.listToday.useQuery();

  // Mutations — invalidate all order queries so both queue and search stay in sync
  const onSuccess = () => utils.order.invalidate();
  const createMut = trpc.order.create.useMutation({ onSuccess });
  const updateMut = trpc.order.update.useMutation({ onSuccess });
  const cancelMut = trpc.order.cancel.useMutation({ onSuccess });
  const holdMut = trpc.order.hold.useMutation({ onSuccess });
  const resumeMut = trpc.order.resume.useMutation({ onSuccess });
  const deleteMut = trpc.order.delete.useMutation({ onSuccess });

  // Lookup maps (memoized to avoid rebuilding on every render)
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

  // Ticket count per order
  const ticketCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of (ticketsQuery.data ?? []) as Ticket[]) {
      map.set(t.orderId, (map.get(t.orderId) ?? 0) + 1);
    }
    return map;
  }, [ticketsQuery.data]);

  // Map to view models
  const orders: OrderListViewModel[] = useMemo(() =>
    (ordersQuery.data ?? []).map((o) =>
      mapOrderToViewModel(
        o,
        customerLookup,
        projectLookup,
        mixLookup,
        additiveLookup,
        ticketCountMap,
        tz,
        plantLookup,
        linesByOrderId.get(o.id) ?? [],
        extraLookup,
      ),
    ),
    [
      ordersQuery.data, customerLookup, projectLookup, mixLookup, additiveLookup,
      ticketCountMap, tz, plantLookup, linesByOrderId, extraLookup,
    ],
  );

  return {
    orders,
    customers: customersQuery.data ?? [],
    projects: projectsQuery.data ?? [],
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: (extrasQuery.data ?? []) as Extra[],
    plants: plantsQuery.data ?? [],
    isLoading:
      ordersQuery.isLoading || orderLinesQuery.isLoading || customersQuery.isLoading || projectsQuery.isLoading ||
      mixesQuery.isLoading || additivesQuery.isLoading || plantsQuery.isLoading,
    error:
      ordersQuery.error || orderLinesQuery.error || customersQuery.error || projectsQuery.error ||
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
    deleteOrder: (orderId: string) =>
      deleteMut.mutateAsync({ orderId }),
  };
}
