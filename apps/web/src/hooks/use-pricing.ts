import type {
  Additive, Customer, Extra, Job, Mix, Plant, Price,
  PriceConfigViewModel, PriceCreateInput, PriceUpdateInput, UiTone,
} from "@dcop/types";
import { useMemo } from "react";

import { trpc } from "@/lib/trpc";
import { formatCurrency, formatLastUpdate } from "@/lib/format";
import {
  priceStatusBadgeVariant,
  priceScopeLabel,
  priceProductTypeLabel,
} from "@/lib/status-maps";

const REF_STALE_TIME = 5 * 60 * 1000; // 5 min for reference data

/* ------------------------------------------------------------------ */
/*  Label helpers                                                      */
/* ------------------------------------------------------------------ */

const calcMethodLabels: Record<string, string> = {
  flat: "Flat",
  per_yd: "Per Yard",
  per_yd_under: "Per Yd Under",
  per_minute: "Per Minute",
  per_mile: "Per Mile",
  multiplier: "Multiplier",
  percentage: "Percentage",
};

function formatCalcRate(method: string, rate: number): string {
  if (method === "percentage") return `${rate}%`;
  if (method === "multiplier") return `${rate}x`;
  return `$${rate.toFixed(2)}`;
}

function formatCalcThreshold(method: string, threshold: number | null): string | null {
  if (threshold == null) return null;
  if (method === "per_yd_under") return `min ${threshold} yd`;
  if (method === "per_minute") return `after ${threshold} min`;
  if (method === "per_mile") return `over ${threshold} mi`;
  return `threshold: ${threshold}`;
}

function formatDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/* ------------------------------------------------------------------ */
/*  Name resolution                                                    */
/* ------------------------------------------------------------------ */

function resolveProductName(
  p: Price,
  mixMap: Map<string, Mix>,
  additiveMap: Map<string, Additive>,
  extraMap: Map<string, Extra>,
): string {
  if (p.productType === "mix") {
    const mix = mixMap.get(p.productId);
    return mix ? `${mix.code} — ${mix.name}` : p.productId;
  }
  if (p.productType === "additive") {
    const additive = additiveMap.get(p.productId);
    return additive ? `${additive.code} — ${additive.name}` : p.productId;
  }
  if (p.productType === "extra") {
    const extra = extraMap.get(p.productId);
    return extra ? `${extra.code} — ${extra.name}` : p.productId;
  }
  return p.productId;
}

function resolveScopeEntityName(
  p: Price,
  customerMap: Map<string, Customer>,
  jobMap: Map<string, Job>,
  plantMap: Map<string, Plant>,
): string | null {
  if (!p.scopeId) return null;
  if (p.scope === "customer") {
    const c = customerMap.get(p.scopeId);
    return c?.name ?? p.scopeId;
  }
  if (p.scope === "job") {
    const j = jobMap.get(p.scopeId);
    return j ? `${j.code} — ${j.name}` : p.scopeId;
  }
  if (p.scope === "plant") {
    const pl = plantMap.get(p.scopeId);
    return pl?.name ?? p.scopeId;
  }
  // area — no area lookup loaded currently
  return p.scopeId;
}

/* ------------------------------------------------------------------ */
/*  View-model mapper                                                  */
/* ------------------------------------------------------------------ */

function mapPriceToViewModel(
  p: Price,
  mixMap: Map<string, Mix>,
  additiveMap: Map<string, Additive>,
  extraMap: Map<string, Extra>,
  customerMap: Map<string, Customer>,
  jobMap: Map<string, Job>,
  plantMap: Map<string, Plant>,
): PriceConfigViewModel {
  return {
    id: p.id,
    productType: p.productType,
    productId: p.productId,
    productName: resolveProductName(p, mixMap, additiveMap, extraMap),
    productTypeLabel: priceProductTypeLabel[p.productType] ?? p.productType,
    scope: p.scope,
    scopeId: p.scopeId,
    scopeEntityName: resolveScopeEntityName(p, customerMap, jobMap, plantMap),
    scopeLabel: priceScopeLabel[p.scope] ?? p.scope,

    pricePerUnit: p.pricePerUnit,
    pricePerUnitLabel: p.pricePerUnit != null ? formatCurrency(p.pricePerUnit) : null,
    calcRate: p.calcRate,
    calcMethod: p.calcMethod,
    calcRateLabel:
      p.calcRate != null && p.calcMethod ? formatCalcRate(p.calcMethod, p.calcRate) : null,
    calcMethodLabel: p.calcMethod ? (calcMethodLabels[p.calcMethod] ?? p.calcMethod) : null,
    calcThreshold: p.calcThreshold,
    calcThresholdLabel:
      p.calcMethod ? formatCalcThreshold(p.calcMethod, p.calcThreshold) : null,
    waived: p.waived,

    minQuantity: p.minQuantity,
    minQuantityLabel: p.minQuantity != null ? `≥ ${p.minQuantity} yd` : null,
    effectiveFrom: p.effectiveFrom,
    effectiveFromLabel: formatDate(p.effectiveFrom),
    effectiveTo: p.effectiveTo,
    effectiveToLabel: p.effectiveTo ? formatDate(p.effectiveTo) : null,

    status: p.status,
    statusTone: (priceStatusBadgeVariant[p.status] ?? "secondary") as UiTone,

    notes: p.notes,
    createdBy: p.createdBy,
    lastUpdateLabel: formatLastUpdate(p.updatedAt),
  };
}

/* ------------------------------------------------------------------ */
/*  Lookup builders                                                    */
/* ------------------------------------------------------------------ */

function buildMap<T extends { id: string }>(data: T[] | undefined): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of data ?? []) map.set(item.id, item);
  return map;
}

/* ------------------------------------------------------------------ */
/*  Main hook — standalone /pricing page                               */
/* ------------------------------------------------------------------ */

export function usePricing() {
  const utils = trpc.useUtils();

  // Price data (fetch all — no pagination for now)
  const pricesQuery = trpc.pricing.list.useQuery({ limit: 100 });

  // Reference data
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const customersQuery = trpc.customer.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const jobsQuery = trpc.job.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  // Mutations
  const createMut = trpc.pricing.create.useMutation({
    onSuccess: () => {
      utils.pricing.list.invalidate();
      utils.pricing.listByCustomer.invalidate();
      utils.pricing.listByJob.invalidate();
    },
  });
  const updateMut = trpc.pricing.update.useMutation({
    onSuccess: () => {
      utils.pricing.list.invalidate();
      utils.pricing.listByCustomer.invalidate();
      utils.pricing.listByJob.invalidate();
    },
  });
  const deleteMut = trpc.pricing.delete.useMutation({
    onSuccess: () => {
      utils.pricing.list.invalidate();
      utils.pricing.listByCustomer.invalidate();
      utils.pricing.listByJob.invalidate();
    },
  });

  // Lookup maps
  const mixMap = useMemo(() => buildMap(mixesQuery.data), [mixesQuery.data]);
  const additiveMap = useMemo(() => buildMap(additivesQuery.data), [additivesQuery.data]);
  const extraMap = useMemo(() => buildMap(extrasQuery.data), [extrasQuery.data]);
  const customerMap = useMemo(() => buildMap(customersQuery.data), [customersQuery.data]);
  const jobMap = useMemo(() => buildMap(jobsQuery.data), [jobsQuery.data]);
  const plantMap = useMemo(() => buildMap(plantsQuery.data), [plantsQuery.data]);

  // Map to view models
  const prices: PriceConfigViewModel[] = useMemo(
    () =>
      (pricesQuery.data?.items ?? []).map((p) =>
        mapPriceToViewModel(p, mixMap, additiveMap, extraMap, customerMap, jobMap, plantMap),
      ),
    [pricesQuery.data, mixMap, additiveMap, extraMap, customerMap, jobMap, plantMap],
  );

  return {
    prices,
    isLoading: pricesQuery.isLoading,
    error: pricesQuery.error,
    createPrice: (input: PriceCreateInput) => createMut.mutateAsync(input),
    updatePrice: (priceId: string, input: PriceUpdateInput) =>
      updateMut.mutateAsync({ priceId, ...input }),
    deletePrice: (priceId: string) => deleteMut.mutateAsync({ priceId }),
    // Reference lists for form selects
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
    customers: customersQuery.data ?? [],
    jobs: jobsQuery.data ?? [],
    plants: plantsQuery.data ?? [],
  };
}

/* ------------------------------------------------------------------ */
/*  Scoped hooks — customer / job detail tabs                          */
/* ------------------------------------------------------------------ */

export function usePricingByCustomer(customerId: string) {
  const utils = trpc.useUtils();

  const pricesQuery = trpc.pricing.listByCustomer.useQuery(
    { customerId },
    { enabled: !!customerId },
  );
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  const createMut = trpc.pricing.create.useMutation({
    onSuccess: () => {
      utils.pricing.listByCustomer.invalidate({ customerId });
      utils.pricing.list.invalidate();
    },
  });
  const updateMut = trpc.pricing.update.useMutation({
    onSuccess: () => {
      utils.pricing.listByCustomer.invalidate({ customerId });
      utils.pricing.list.invalidate();
    },
  });
  const deleteMut = trpc.pricing.delete.useMutation({
    onSuccess: () => {
      utils.pricing.listByCustomer.invalidate({ customerId });
      utils.pricing.list.invalidate();
    },
  });

  const mixMap = useMemo(() => buildMap(mixesQuery.data), [mixesQuery.data]);
  const additiveMap = useMemo(() => buildMap(additivesQuery.data), [additivesQuery.data]);
  const extraMap = useMemo(() => buildMap(extrasQuery.data), [extrasQuery.data]);
  const emptyCustomerMap = useMemo(() => new Map<string, Customer>(), []);
  const emptyJobMap = useMemo(() => new Map<string, Job>(), []);
  const emptyPlantMap = useMemo(() => new Map<string, Plant>(), []);

  const prices: PriceConfigViewModel[] = useMemo(
    () =>
      (pricesQuery.data ?? []).map((p) =>
        mapPriceToViewModel(p, mixMap, additiveMap, extraMap, emptyCustomerMap, emptyJobMap, emptyPlantMap),
      ),
    [pricesQuery.data, mixMap, additiveMap, extraMap, emptyCustomerMap, emptyJobMap, emptyPlantMap],
  );

  return {
    prices,
    isLoading: pricesQuery.isLoading,
    error: pricesQuery.error,
    createPrice: (input: PriceCreateInput) => createMut.mutateAsync(input),
    updatePrice: (priceId: string, input: PriceUpdateInput) =>
      updateMut.mutateAsync({ priceId, ...input }),
    deletePrice: (priceId: string) => deleteMut.mutateAsync({ priceId }),
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
  };
}

export function usePricingByJob(jobId: string) {
  const utils = trpc.useUtils();

  const pricesQuery = trpc.pricing.listByJob.useQuery(
    { jobId },
    { enabled: !!jobId },
  );
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  const createMut = trpc.pricing.create.useMutation({
    onSuccess: () => {
      utils.pricing.listByJob.invalidate({ jobId });
      utils.pricing.list.invalidate();
    },
  });
  const updateMut = trpc.pricing.update.useMutation({
    onSuccess: () => {
      utils.pricing.listByJob.invalidate({ jobId });
      utils.pricing.list.invalidate();
    },
  });
  const deleteMut = trpc.pricing.delete.useMutation({
    onSuccess: () => {
      utils.pricing.listByJob.invalidate({ jobId });
      utils.pricing.list.invalidate();
    },
  });

  const mixMap = useMemo(() => buildMap(mixesQuery.data), [mixesQuery.data]);
  const additiveMap = useMemo(() => buildMap(additivesQuery.data), [additivesQuery.data]);
  const extraMap = useMemo(() => buildMap(extrasQuery.data), [extrasQuery.data]);
  const emptyCustomerMap = useMemo(() => new Map<string, Customer>(), []);
  const emptyJobMap = useMemo(() => new Map<string, Job>(), []);
  const emptyPlantMap = useMemo(() => new Map<string, Plant>(), []);

  const prices: PriceConfigViewModel[] = useMemo(
    () =>
      (pricesQuery.data ?? []).map((p) =>
        mapPriceToViewModel(p, mixMap, additiveMap, extraMap, emptyCustomerMap, emptyJobMap, emptyPlantMap),
      ),
    [pricesQuery.data, mixMap, additiveMap, extraMap, emptyCustomerMap, emptyJobMap, emptyPlantMap],
  );

  return {
    prices,
    isLoading: pricesQuery.isLoading,
    error: pricesQuery.error,
    createPrice: (input: PriceCreateInput) => createMut.mutateAsync(input),
    updatePrice: (priceId: string, input: PriceUpdateInput) =>
      updateMut.mutateAsync({ priceId, ...input }),
    deletePrice: (priceId: string) => deleteMut.mutateAsync({ priceId }),
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
  };
}
