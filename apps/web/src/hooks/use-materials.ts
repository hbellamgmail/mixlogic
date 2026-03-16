import type { Material, MaterialCreateInput, MaterialConfigViewModel, MaterialUpdateInput, UiTone } from "@dcop/types";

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

export function useMaterials() {
  const utils = trpc.useUtils();

  const materialsQuery = trpc.material.list.useQuery();
  const plantCountsQuery = trpc.material.plantMaterial.plantCounts.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();

  const createMaterial = trpc.material.create.useMutation({
    onSuccess: () => utils.material.list.invalidate(),
  });
  const updateMaterialMut = trpc.material.update.useMutation({
    onSuccess: () => utils.material.list.invalidate(),
  });
  const deleteMaterialMut = trpc.material.delete.useMutation({
    onSuccess: () => {
      utils.material.list.invalidate();
      utils.material.plantMaterial.plantCounts.invalidate();
    },
  });

  const plantCounts = plantCountsQuery.data ?? {};

  const materials: MaterialConfigViewModel[] = (materialsQuery.data ?? []).map((m) =>
    mapMaterialToViewModel(m, plantCounts),
  );

  const totalPlantCount = (plantsQuery.data ?? []).length;

  return {
    materials,
    totalPlantCount,
    isLoading: materialsQuery.isLoading,
    error: materialsQuery.error,
    addMaterial: (input: MaterialCreateInput) => createMaterial.mutateAsync(input),
    updateMaterial: (materialId: string, input: MaterialUpdateInput) =>
      updateMaterialMut.mutateAsync({ materialId, ...input }),
    deleteMaterial: (materialId: string) => deleteMaterialMut.mutateAsync({ materialId }),
  };
}
