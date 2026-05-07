import type {
  AsphaltMixSpecs,
  ConcreteMixSpecs,
  Mix,
  MixCatalogQueryInput,
  MixCatalogSummary,
  MixConfigViewModel,
  MixCreateInput,
  MixUpdateInput,
  UiTone,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

const businessLineLabels: Record<string, string> = {
  ready_mix: "Ready Mix",
  asphalt: "Asphalt",
};

const specTypeLabels: Record<string, string> = {
  performance: "Performance",
  dot: "DOT",
  proprietary: "Proprietary",
};

const statusToneMap: Record<string, UiTone> = {
  active: "success",
  inactive: "neutral",
  discontinued: "danger",
};

function isConcrete(specs: Mix["specs"]): specs is ConcreteMixSpecs {
  return "psiRating" in specs;
}

function buildSpecsLabel(mix: Mix): string {
  if (isConcrete(mix.specs)) {
    const s = mix.specs;
    const parts = [`${s.psiRating} PSI`, `${s.slumpIn}" slump`, `${s.maxAggSizeIn}" agg`];
    if (s.airEntrained) parts.push("air");
    return parts.join(", ");
  }
  const s = mix.specs as AsphaltMixSpecs;
  return `${s.binderGrade}, ${s.binderContentPct}% binder, ${s.aggGradation}`;
}

function mapMixToViewModel(mix: Mix): MixConfigViewModel {
  return {
    id: mix.id,
    code: mix.code,
    name: mix.name,
    externalId: mix.externalId,
    businessLine: mix.businessLine,
    businessLineLabel: businessLineLabels[mix.businessLine] ?? mix.businessLine,
    status: mix.status,
    statusTone: statusToneMap[mix.status] ?? "neutral",
    specs: mix.specs,
    specType: mix.specType,
    specTypeLabel: specTypeLabels[mix.specType] ?? mix.specType,
    specsLabel: buildSpecsLabel(mix),
    dotSpec: mix.dotSpec,
    category: mix.category,
    tags: mix.tags,
    specialInstructions: mix.specialInstructions,
    listPricePerUnit: mix.listPricePerUnit,
    priceLabel: mix.listPricePerUnit != null
      ? `$${mix.listPricePerUnit.toFixed(2)}/${mix.unitOfMeasure}`
      : null,
    unitOfMeasure: mix.unitOfMeasure,
    sortOrder: mix.sortOrder,
    lastUpdateLabel: formatLastUpdate(mix.updatedAt),
  };
}

export function useMixes(catalogInput?: MixCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query (used when catalogInput is provided)
  const catalogQuery = trpc.mix.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  const summaryQuery = trpc.mix.summary.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const createMix = trpc.mix.create.useMutation({
    onSuccess: () => {
      utils.mix.list.invalidate();
      utils.mix.listCatalog.invalidate();
      utils.mix.summary.invalidate();
    },
  });
  const updateMixMut = trpc.mix.update.useMutation({
    onSuccess: () => {
      utils.mix.list.invalidate();
      utils.mix.listCatalog.invalidate();
      utils.mix.summary.invalidate();
    },
  });
  const deleteMixMut = trpc.mix.delete.useMutation({
    onSuccess: () => {
      utils.mix.list.invalidate();
      utils.mix.listCatalog.invalidate();
      utils.mix.summary.invalidate();
    },
  });

  // Paginated items from server
  const catalogItems: MixConfigViewModel[] = (catalogQuery.data?.items ?? []).map(mapMixToViewModel);

  const summary: MixCatalogSummary = summaryQuery.data ?? {
    total: 0,
    readyMix: 0,
    asphalt: 0,
    active: 0,
    withPrice: 0,
  };

  return {
    // Catalog (paginated, filtered by server)
    mixes: catalogItems,
    summary,
    // Pagination metadata from server
    page: catalogQuery.data?.page ?? 1,
    pageSize: catalogQuery.data?.pageSize ?? 50,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Loading / error
    isLoading: (catalogInput ? catalogQuery.isLoading : false) || summaryQuery.isLoading,
    error: catalogQuery.error ?? summaryQuery.error,
    // Mutations
    addMix: (input: MixCreateInput) => createMix.mutateAsync(input),
    updateMix: (mixId: string, input: MixUpdateInput) =>
      updateMixMut.mutateAsync({ mixId, ...input }),
    deleteMix: (mixId: string) => deleteMixMut.mutateAsync({ mixId }),
  };
}
