import type {
  Additive, Area, Customer, Extra, Mix, Plant, Price,
  PriceActivationPreviewInput,
  PriceCatalogQueryInput, PriceCatalogRow, PriceConfigViewModel, PriceCreateInput, PriceUpdateInput, Project, UiTone,
} from "@dcop/types";
import { useMemo } from "react";

import { trpc } from "@/lib/trpc";
import { formatCurrency, formatDateOnly, formatLastUpdate } from "@/lib/format";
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
  areaMap: Map<string, Area>,
  customerMap: Map<string, Customer>,
  projectMap: Map<string, Project>,
  plantMap: Map<string, Plant>,
): string | null {
  if (!p.scopeId) return null;
  if (p.scope === "area") {
    const area = areaMap.get(p.scopeId);
    return area?.name ?? p.scopeId;
  }
  if (p.scope === "customer") {
    const c = customerMap.get(p.scopeId);
    return c?.name ?? p.scopeId;
  }
  if (p.scope === "project") {
    const proj = projectMap.get(p.scopeId);
    return proj ? `${proj.code} — ${proj.name}` : p.scopeId;
  }
  if (p.scope === "plant") {
    const pl = plantMap.get(p.scopeId);
    return pl?.name ?? p.scopeId;
  }
  return p.scopeId;
}

/* ------------------------------------------------------------------ */
/*  View-model mapper                                                  */
/* ------------------------------------------------------------------ */

function mapPriceToViewModel(
  p: Price | PriceCatalogRow,
  mixMap: Map<string, Mix>,
  additiveMap: Map<string, Additive>,
  extraMap: Map<string, Extra>,
  areaMap: Map<string, Area>,
  customerMap: Map<string, Customer>,
  projectMap: Map<string, Project>,
  plantMap: Map<string, Plant>,
): PriceConfigViewModel {
  const productName =
    "productName" in p
      ? p.productName
      : resolveProductName(p, mixMap, additiveMap, extraMap);
  const scopeEntityName =
    "scopeEntityName" in p
      ? p.scopeEntityName
      : resolveScopeEntityName(p, areaMap, customerMap, projectMap, plantMap);

  return {
    id: p.id,
    productType: p.productType,
    productId: p.productId,
    productName,
    productTypeLabel: priceProductTypeLabel[p.productType] ?? p.productType,
    scope: p.scope,
    scopeId: p.scopeId,
    scopeEntityName,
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

    effectiveFrom: p.effectiveFrom,
    effectiveFromLabel: formatDateOnly(p.effectiveFrom),
    effectiveTo: p.effectiveTo,
    effectiveToLabel: p.effectiveTo ? formatDateOnly(p.effectiveTo) : null,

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

export function usePricing(catalogInput: PriceCatalogQueryInput) {
  const utils = trpc.useUtils();

  const catalogQuery = trpc.pricing.listCatalog.useQuery(catalogInput, {
    placeholderData: (previousData) => previousData,
  });
  const summaryQuery = trpc.pricing.summary.useQuery();

  // Reference data
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const areasQuery = trpc.area.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const customersQuery = trpc.customer.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const projectsQuery = trpc.project.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const plantsQuery = trpc.plant.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  // Mutations
  const createMut = trpc.pricing.create.useMutation({
    onSuccess: () => {
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
      utils.pricing.listByCustomer.invalidate();
      utils.pricing.listByProject.invalidate();
    },
  });
  const updateMut = trpc.pricing.update.useMutation({
    onSuccess: () => {
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
      utils.pricing.listByCustomer.invalidate();
      utils.pricing.listByProject.invalidate();
    },
  });
  const deleteMut = trpc.pricing.delete.useMutation({
    onSuccess: () => {
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
      utils.pricing.listByCustomer.invalidate();
      utils.pricing.listByProject.invalidate();
    },
  });

  // Lookup maps
  const mixMap = useMemo(() => buildMap(mixesQuery.data), [mixesQuery.data]);
  const additiveMap = useMemo(() => buildMap(additivesQuery.data), [additivesQuery.data]);
  const extraMap = useMemo(() => buildMap(extrasQuery.data), [extrasQuery.data]);
  const areaMap = useMemo(() => buildMap(areasQuery.data), [areasQuery.data]);
  const customerMap = useMemo(() => buildMap(customersQuery.data), [customersQuery.data]);
  const projectMap = useMemo(() => buildMap(projectsQuery.data), [projectsQuery.data]);
  const plantMap = useMemo(() => buildMap(plantsQuery.data), [plantsQuery.data]);

  // Map to view models
  const prices: PriceConfigViewModel[] = useMemo(
    () =>
      (catalogQuery.data?.items ?? []).map((p) =>
        mapPriceToViewModel(p, mixMap, additiveMap, extraMap, areaMap, customerMap, projectMap, plantMap),
      ),
    [catalogQuery.data?.items, mixMap, additiveMap, extraMap, areaMap, customerMap, projectMap, plantMap],
  );

  return {
    prices,
    summary: summaryQuery.data ?? {
      totalRules: 0,
      activeRules: 0,
      draftRules: 0,
      overrideRules: 0,
      baseRules: 0,
      waivedRules: 0,
    },
    page: catalogQuery.data?.page ?? catalogInput.page,
    pageSize: catalogQuery.data?.pageSize ?? catalogInput.pageSize,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isLoading: catalogQuery.isLoading || summaryQuery.isLoading,
    isFetchingCatalog: catalogQuery.isFetching,
    error: catalogQuery.error ?? summaryQuery.error,
    previewActivation: (input: PriceActivationPreviewInput) =>
      utils.pricing.previewActivation.fetch(input),
    createPrice: (input: PriceCreateInput) => createMut.mutateAsync(input),
    updatePrice: (priceId: string, input: PriceUpdateInput) =>
      updateMut.mutateAsync({ priceId, ...input }),
    deletePrice: (priceId: string) => deleteMut.mutateAsync({ priceId }),
    // Reference lists for form selects
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
    areas: areasQuery.data ?? [],
    customers: customersQuery.data ?? [],
    projects: projectsQuery.data ?? [],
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
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
    },
  });
  const updateMut = trpc.pricing.update.useMutation({
    onSuccess: () => {
      utils.pricing.listByCustomer.invalidate({ customerId });
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
    },
  });
  const deleteMut = trpc.pricing.delete.useMutation({
    onSuccess: () => {
      utils.pricing.listByCustomer.invalidate({ customerId });
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
    },
  });

  const mixMap = useMemo(() => buildMap(mixesQuery.data), [mixesQuery.data]);
  const additiveMap = useMemo(() => buildMap(additivesQuery.data), [additivesQuery.data]);
  const extraMap = useMemo(() => buildMap(extrasQuery.data), [extrasQuery.data]);
  const emptyAreaMap = useMemo(() => new Map<string, Area>(), []);
  const emptyCustomerMap = useMemo(() => new Map<string, Customer>(), []);
  const emptyProjectMap = useMemo(() => new Map<string, Project>(), []);
  const emptyPlantMap = useMemo(() => new Map<string, Plant>(), []);

  const prices: PriceConfigViewModel[] = useMemo(
    () =>
      (pricesQuery.data ?? []).map((p) =>
        mapPriceToViewModel(
          p,
          mixMap,
          additiveMap,
          extraMap,
          emptyAreaMap,
          emptyCustomerMap,
          emptyProjectMap,
          emptyPlantMap,
        ),
      ),
    [pricesQuery.data, mixMap, additiveMap, extraMap, emptyAreaMap, emptyCustomerMap, emptyProjectMap, emptyPlantMap],
  );

  return {
    prices,
    isLoading: pricesQuery.isLoading,
    error: pricesQuery.error,
    previewActivation: (input: PriceActivationPreviewInput) =>
      utils.pricing.previewActivation.fetch(input),
    createPrice: (input: PriceCreateInput) => createMut.mutateAsync(input),
    updatePrice: (priceId: string, input: PriceUpdateInput) =>
      updateMut.mutateAsync({ priceId, ...input }),
    deletePrice: (priceId: string) => deleteMut.mutateAsync({ priceId }),
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
  };
}

export function usePricingByProject(projectId: string) {
  const utils = trpc.useUtils();

  const pricesQuery = trpc.pricing.listByProject.useQuery(
    { projectId },
    { enabled: !!projectId },
  );
  const mixesQuery = trpc.mix.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const additivesQuery = trpc.additive.list.useQuery(undefined, { staleTime: REF_STALE_TIME });
  const extrasQuery = trpc.extra.list.useQuery(undefined, { staleTime: REF_STALE_TIME });

  const createMut = trpc.pricing.create.useMutation({
    onSuccess: () => {
      utils.pricing.listByProject.invalidate({ projectId });
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
    },
  });
  const updateMut = trpc.pricing.update.useMutation({
    onSuccess: () => {
      utils.pricing.listByProject.invalidate({ projectId });
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
    },
  });
  const deleteMut = trpc.pricing.delete.useMutation({
    onSuccess: () => {
      utils.pricing.listByProject.invalidate({ projectId });
      utils.pricing.list.invalidate();
      utils.pricing.listCatalog.invalidate();
      utils.pricing.summary.invalidate();
    },
  });

  const mixMap = useMemo(() => buildMap(mixesQuery.data), [mixesQuery.data]);
  const additiveMap = useMemo(() => buildMap(additivesQuery.data), [additivesQuery.data]);
  const extraMap = useMemo(() => buildMap(extrasQuery.data), [extrasQuery.data]);
  const emptyAreaMap = useMemo(() => new Map<string, Area>(), []);
  const emptyCustomerMap = useMemo(() => new Map<string, Customer>(), []);
  const emptyProjectMap = useMemo(() => new Map<string, Project>(), []);
  const emptyPlantMap = useMemo(() => new Map<string, Plant>(), []);

  const prices: PriceConfigViewModel[] = useMemo(
    () =>
      (pricesQuery.data ?? []).map((p) =>
        mapPriceToViewModel(
          p,
          mixMap,
          additiveMap,
          extraMap,
          emptyAreaMap,
          emptyCustomerMap,
          emptyProjectMap,
          emptyPlantMap,
        ),
      ),
    [pricesQuery.data, mixMap, additiveMap, extraMap, emptyAreaMap, emptyCustomerMap, emptyProjectMap, emptyPlantMap],
  );

  return {
    prices,
    isLoading: pricesQuery.isLoading,
    error: pricesQuery.error,
    previewActivation: (input: PriceActivationPreviewInput) =>
      utils.pricing.previewActivation.fetch(input),
    createPrice: (input: PriceCreateInput) => createMut.mutateAsync(input),
    updatePrice: (priceId: string, input: PriceUpdateInput) =>
      updateMut.mutateAsync({ priceId, ...input }),
    deletePrice: (priceId: string) => deleteMut.mutateAsync({ priceId }),
    mixes: mixesQuery.data ?? [],
    additives: additivesQuery.data ?? [],
    extras: extrasQuery.data ?? [],
  };
}
