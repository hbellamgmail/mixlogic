import type { Additive, AdditiveCatalogQueryInput, AdditiveCreateInput, AdditiveConfigViewModel, AdditiveUpdateInput, Material, Mix, UiTone } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

const statusToneMap: Record<string, UiTone> = {
  active: "success",
  inactive: "neutral",
};

function mapAdditiveToViewModel(
  additive: Additive,
  materialMap: Record<string, string>,
): AdditiveConfigViewModel {
  const compatibleMixIds = additive.compatibleMixIds ?? [];
  return {
    id: additive.id,
    code: additive.code,
    name: additive.name,
    externalId: additive.externalId,
    status: additive.status,
    statusTone: statusToneMap[additive.status] ?? "neutral",
    defaultMaterialId: additive.defaultMaterialId,
    defaultMaterialName: additive.defaultMaterialId
      ? (materialMap[additive.defaultMaterialId] ?? null)
      : null,
    defaultDosage: additive.defaultDosage,
    unitOfMeasure: additive.unitOfMeasure,
    pricePerUnit: additive.pricePerUnit,
    priceLabel: `$${additive.pricePerUnit.toFixed(2)}/${additive.unitOfMeasure}`,
    compatibleMixIds: additive.compatibleMixIds,
    compatibleMixCount: compatibleMixIds.length,
    affectsDrumTime: additive.affectsDrumTime,
    drumTimeAdjustMin: additive.drumTimeAdjustMin,
    drumTimeLabel: additive.affectsDrumTime && additive.drumTimeAdjustMin != null
      ? `${additive.drumTimeAdjustMin > 0 ? "+" : ""}${additive.drumTimeAdjustMin} min`
      : null,
    sortOrder: additive.sortOrder,
    lastUpdateLabel: formatLastUpdate(additive.updatedAt),
  };
}

export function useAdditives(catalogInput?: AdditiveCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query
  const catalogQuery = trpc.additive.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  // Full list for summary metrics
  const allAdditivesQuery = trpc.additive.list.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  // Reference data for form dropdowns and view model mapping
  const materialsQuery = trpc.material.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();

  const createAdditive = trpc.additive.create.useMutation({
    onSuccess: () => {
      utils.additive.list.invalidate();
      utils.additive.listCatalog.invalidate();
    },
  });
  const updateAdditiveMut = trpc.additive.update.useMutation({
    onSuccess: () => {
      utils.additive.list.invalidate();
      utils.additive.listCatalog.invalidate();
    },
  });
  const deleteAdditiveMut = trpc.additive.delete.useMutation({
    onSuccess: () => {
      utils.additive.list.invalidate();
      utils.additive.listCatalog.invalidate();
    },
  });

  const materials: Material[] = materialsQuery.data ?? [];
  const mixes: Mix[] = mixesQuery.data ?? [];

  const materialMap: Record<string, string> = {};
  for (const m of materials) {
    materialMap[m.id] = m.name;
  }

  const catalogItems: AdditiveConfigViewModel[] = (catalogQuery.data?.items ?? []).map((a) =>
    mapAdditiveToViewModel(a, materialMap),
  );
  const allAdditives: AdditiveConfigViewModel[] = (allAdditivesQuery.data ?? []).map((a) =>
    mapAdditiveToViewModel(a, materialMap),
  );

  return {
    additives: catalogInput ? catalogItems : allAdditives,
    allAdditives,
    materials,
    mixes,
    // Pagination metadata from server
    page: catalogQuery.data?.page ?? 1,
    pageSize: catalogQuery.data?.pageSize ?? 50,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Loading / error
    isLoading: catalogInput ? catalogQuery.isLoading : allAdditivesQuery.isLoading,
    error: catalogQuery.error ?? allAdditivesQuery.error,
    // Mutations
    addAdditive: (input: AdditiveCreateInput) => createAdditive.mutateAsync(input),
    updateAdditive: (additiveId: string, input: AdditiveUpdateInput) =>
      updateAdditiveMut.mutateAsync({ additiveId, ...input }),
    deleteAdditive: (additiveId: string) => deleteAdditiveMut.mutateAsync({ additiveId }),
  };
}
