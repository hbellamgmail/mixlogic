import type {
  Material,
  Plant,
  PlantMaterial,
  PlantMaterialConfigViewModel,
  PlantMaterialCreateInput,
  PlantMaterialUpdateInput,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";

function mapPlantMaterialToViewModel(
  pm: PlantMaterial,
  plantLookup: Map<string, Plant>,
  purchaseUom: string,
): PlantMaterialConfigViewModel {
  const plant = plantLookup.get(pm.plantId);
  const levelPct =
    pm.currentLevel != null && pm.capacity != null && pm.capacity > 0
      ? Math.round((pm.currentLevel / pm.capacity) * 100)
      : null;

  return {
    id: pm.id,
    plantId: pm.plantId,
    plantName: plant?.name ?? "Unknown plant",
    materialId: pm.materialId,
    supplier: pm.supplier,
    source: pm.source,
    costPerUnit: pm.costPerUnit,
    costLabel: `$${pm.costPerUnit.toFixed(4)}/${purchaseUom}`,
    storageLocation: pm.storageLocation,
    capacity: pm.capacity,
    currentLevel: pm.currentLevel,
    levelPct,
    reorderPoint: pm.reorderPoint,
    specificGravity: pm.specificGravity,
    absorptionPct: pm.absorptionPct,
    currentMoisturePct: pm.currentMoisturePct,
  };
}

export function useMaterialDetail(materialId: string) {
  const utils = trpc.useUtils();

  // Queries
  const materialQuery = trpc.material.getById.useQuery(
    { materialId },
    { enabled: !!materialId },
  );
  const assignmentsQuery = trpc.material.plantMaterial.listByMaterial.useQuery(
    { materialId },
    { enabled: !!materialId },
  );
  const plantsQuery = trpc.plant.list.useQuery();

  // Mutations
  const assignMutation = trpc.material.plantMaterial.create.useMutation({
    onSuccess: () => {
      utils.material.plantMaterial.listByMaterial.invalidate({ materialId });
      utils.material.list.invalidate();
      utils.material.plantMaterial.plantCounts.invalidate();
    },
  });
  const updateMutation = trpc.material.plantMaterial.update.useMutation({
    onSuccess: () => {
      utils.material.plantMaterial.listByMaterial.invalidate({ materialId });
    },
  });
  const removeMutation = trpc.material.plantMaterial.delete.useMutation({
    onSuccess: () => {
      utils.material.plantMaterial.listByMaterial.invalidate({ materialId });
      utils.material.list.invalidate();
      utils.material.plantMaterial.plantCounts.invalidate();
    },
  });
  const bulkAssignMutation = trpc.material.plantMaterial.bulkAssign.useMutation({
    onSuccess: () => {
      utils.material.plantMaterial.listByMaterial.invalidate({ materialId });
      utils.material.list.invalidate();
      utils.material.plantMaterial.plantCounts.invalidate();
    },
  });
  const updateMaterialMut = trpc.material.update.useMutation({
    onSuccess: () => {
      utils.material.getById.invalidate({ materialId });
      utils.material.list.invalidate();
    },
  });

  // Build plant lookup
  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  // Map assignments to view models
  const material = materialQuery.data ?? null;
  const uom = material?.purchaseUom ?? "";

  const plantAssignments: PlantMaterialConfigViewModel[] = (assignmentsQuery.data ?? []).map(
    (pm) => mapPlantMaterialToViewModel(pm, plantLookup, uom),
  );

  // Compute unassigned plants
  const assignedPlantIds = new Set((assignmentsQuery.data ?? []).map((pm) => pm.plantId));
  const allPlants = plantsQuery.data ?? [];
  const unassignedPlants = allPlants.filter((p) => !assignedPlantIds.has(p.id));

  return {
    material,
    plantAssignments,
    allPlants,
    unassignedPlants,
    isLoading: materialQuery.isLoading || assignmentsQuery.isLoading || plantsQuery.isLoading,
    error: materialQuery.error || assignmentsQuery.error,

    assignToPlant: (input: PlantMaterialCreateInput) => assignMutation.mutateAsync(input),
    bulkAssignToAllPlants: () => {
      const plantIds = unassignedPlants.map((p) => p.id);
      if (plantIds.length === 0) return Promise.resolve([]);
      return bulkAssignMutation.mutateAsync({ materialId, plantIds });
    },
    updateAssignment: (plantMaterialId: string, input: PlantMaterialUpdateInput) =>
      updateMutation.mutateAsync({ plantMaterialId, ...input }),
    removeAssignment: (plantMaterialId: string) =>
      removeMutation.mutateAsync({ plantMaterialId }),
    updateMaterial: (input: Parameters<typeof updateMaterialMut.mutateAsync>[0]) =>
      updateMaterialMut.mutateAsync(input),
  };
}
