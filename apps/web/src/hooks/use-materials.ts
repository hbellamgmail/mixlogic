import type { Material, MaterialCatalogQueryInput, MaterialCreateInput, MaterialConfigViewModel, MaterialUpdateInput, UiTone } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

const materialTypeLabels: Record<string, string> = {
  cement: "Cement",
  coarse_aggregate: "Coarse Aggregate",
  fine_aggregate: "Fine Aggregate",
  water: "Water",
  admixture: "Admixture",
  scm: "SCM",
  fiber: "Fiber",
  pigment: "Pigment",
};

const statusToneMap: Record<string, UiTone> = {
  active: "success",
  inactive: "neutral",
};

function mapMaterialToViewModel(
  material: Material,
  plantCounts: Record<string, number>,
): MaterialConfigViewModel {
  return {
    id: material.id,
    code: material.code,
    name: material.name,
    externalId: material.externalId,
    materialType: material.materialType,
    materialTypeLabel: materialTypeLabels[material.materialType] ?? material.materialType,
    subType: material.subType,
    batchUom: material.batchUom,
    inventoryUom: material.inventoryUom,
    dosageUom: material.dosageUom,
    purchaseUom: material.purchaseUom,
    status: material.status,
    statusTone: statusToneMap[material.status] ?? "neutral",
    sortOrder: material.sortOrder,
    plantCount: plantCounts[material.id] ?? 0,
    lastUpdateLabel: formatLastUpdate(material.updatedAt),
  };
}

export function useMaterials(catalogInput?: MaterialCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query (used when catalogInput is provided)
  const catalogQuery = trpc.material.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  // Full list for summary metrics (lightweight — no filters)
  const allMaterialsQuery = trpc.material.list.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const plantCountsQuery = trpc.material.plantMaterial.plantCounts.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();

  const createMaterial = trpc.material.create.useMutation({
    onSuccess: () => {
      utils.material.list.invalidate();
      utils.material.listCatalog.invalidate();
    },
  });
  const updateMaterialMut = trpc.material.update.useMutation({
    onSuccess: () => {
      utils.material.list.invalidate();
      utils.material.listCatalog.invalidate();
    },
  });
  const deleteMaterialMut = trpc.material.delete.useMutation({
    onSuccess: () => {
      utils.material.list.invalidate();
      utils.material.listCatalog.invalidate();
      utils.material.plantMaterial.plantCounts.invalidate();
    },
  });

  const plantCounts = plantCountsQuery.data ?? {};

  // Paginated items from server
  const catalogItems: MaterialConfigViewModel[] = (catalogQuery.data?.items ?? []).map((m) =>
    mapMaterialToViewModel(m, plantCounts),
  );

  // All items for summary metrics
  const allMaterials: MaterialConfigViewModel[] = (allMaterialsQuery.data ?? []).map((m) =>
    mapMaterialToViewModel(m, plantCounts),
  );

  const totalPlantCount = (plantsQuery.data ?? []).length;

  return {
    // Catalog (paginated, filtered by server)
    materials: catalogInput ? catalogItems : allMaterials,
    // Unfiltered list for summary metrics
    allMaterials,
    totalPlantCount,
    // Pagination metadata from server
    page: catalogQuery.data?.page ?? 1,
    pageSize: catalogQuery.data?.pageSize ?? 50,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Loading / error
    isLoading: catalogInput ? catalogQuery.isLoading : allMaterialsQuery.isLoading,
    error: catalogQuery.error ?? allMaterialsQuery.error,
    // Mutations
    addMaterial: (input: MaterialCreateInput) => createMaterial.mutateAsync(input),
    updateMaterial: (materialId: string, input: MaterialUpdateInput) =>
      updateMaterialMut.mutateAsync({ materialId, ...input }),
    deleteMaterial: (materialId: string) => deleteMaterialMut.mutateAsync({ materialId }),
  };
}
