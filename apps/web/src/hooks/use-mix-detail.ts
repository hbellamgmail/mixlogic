import type {
  Plant,
  PlantMix,
  PlantMixConfigViewModel,
  PlantMixCreateInput,
  PlantMixMaterialInput,
  PlantMixUpdateInput,
  MixUpdateInput,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatSeasonDate(mmDd: string): string {
  const [mm, dd] = mmDd.split("-").map(Number);
  return `${MONTH_NAMES[mm - 1]} ${dd}`;
}

function mapPlantMixToViewModel(
  pm: PlantMix,
  plantLookup: Map<string, Plant>,
  uom: string,
  materialCounts: Record<string, number>,
): PlantMixConfigViewModel {
  const plant = plantLookup.get(pm.plantId);

  // Margin computation
  let marginLabel: string | null = null;
  if (pm.plantPricePerUnit != null && pm.materialCostPerUnit != null && pm.materialCostPerUnit > 0) {
    const margin = pm.plantPricePerUnit - pm.materialCostPerUnit;
    const pct = Math.round((margin / pm.plantPricePerUnit) * 100);
    marginLabel = `$${margin.toFixed(2)} (${pct}%)`;
  }

  // Season label
  let seasonLabel: string | null = null;
  if (pm.seasonal && pm.seasonStart && pm.seasonEnd) {
    seasonLabel = `${formatSeasonDate(pm.seasonStart)} \u2013 ${formatSeasonDate(pm.seasonEnd)}`;
  }

  // DOT status
  let dotStatusLabel = "Not approved";
  if (pm.dotApproved) {
    const isExpired = pm.dotApprovalExpiry && new Date(pm.dotApprovalExpiry) < new Date();
    if (isExpired) {
      dotStatusLabel = "Expired";
    } else {
      dotStatusLabel = pm.dotJmfNumber ? `Approved (${pm.dotJmfNumber})` : "Approved";
    }
  }

  return {
    id: pm.id,
    plantId: pm.plantId,
    plantName: plant?.name ?? "Unknown plant",
    mixId: pm.mixId,
    plantMixCode: pm.plantMixCode,
    materialCostPerUnit: pm.materialCostPerUnit,
    materialCostLabel: pm.materialCostPerUnit != null ? `$${pm.materialCostPerUnit.toFixed(2)}/${uom}` : "\u2014",
    plantPricePerUnit: pm.plantPricePerUnit,
    plantPriceLabel: pm.plantPricePerUnit != null ? `$${pm.plantPricePerUnit.toFixed(2)}/${uom}` : "\u2014",
    marginLabel,
    available: pm.available,
    seasonal: pm.seasonal,
    seasonLabel,
    dotApproved: pm.dotApproved,
    dotJmfNumber: pm.dotJmfNumber,
    dotApprovalExpiry: pm.dotApprovalExpiry,
    dotStatusLabel,
    materialCount: materialCounts[pm.id] ?? 0,
  };
}

export function useMixDetail(mixId: string) {
  const utils = trpc.useUtils();

  // Queries
  const mixQuery = trpc.mix.getById.useQuery(
    { mixId },
    { enabled: !!mixId },
  );
  const plantMixesQuery = trpc.mix.plantMix.listByMix.useQuery(
    { mixId },
    { enabled: !!mixId },
  );
  const plantsQuery = trpc.plant.list.useQuery();
  const materialsQuery = trpc.material.list.useQuery();

  // Mutations
  const updateMixMut = trpc.mix.update.useMutation({
    onSuccess: () => {
      utils.mix.getById.invalidate({ mixId });
      utils.mix.list.invalidate();
    },
  });
  const createPlantMixMut = trpc.mix.plantMix.create.useMutation({
    onSuccess: () => utils.mix.plantMix.listByMix.invalidate({ mixId }),
  });
  const updatePlantMixMut = trpc.mix.plantMix.update.useMutation({
    onSuccess: () => utils.mix.plantMix.listByMix.invalidate({ mixId }),
  });
  const deletePlantMixMut = trpc.mix.plantMix.delete.useMutation({
    onSuccess: () => utils.mix.plantMix.listByMix.invalidate({ mixId }),
  });
  const replaceRecipeMut = trpc.mix.plantMix.materials.replace.useMutation();

  // Build lookups
  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  const mix = mixQuery.data ?? null;
  const uom = mix?.unitOfMeasure ?? "yd";

  // For now, materialCounts is empty — we'd need individual queries per plantMix to get counts.
  // We'll populate on demand when the recipe editor opens.
  const materialCounts: Record<string, number> = {};

  const plantMixes: PlantMixConfigViewModel[] = (plantMixesQuery.data ?? []).map((pm) =>
    mapPlantMixToViewModel(pm, plantLookup, uom, materialCounts),
  );

  // Compute unassigned plants
  const assignedPlantIds = new Set((plantMixesQuery.data ?? []).map((pm) => pm.plantId));
  const allPlants = plantsQuery.data ?? [];
  const unassignedPlants = allPlants.filter((p) => !assignedPlantIds.has(p.id));

  return {
    mix,
    plantMixes,
    allPlants,
    unassignedPlants,
    materials: materialsQuery.data ?? [],
    isLoading: mixQuery.isLoading || plantMixesQuery.isLoading || plantsQuery.isLoading,
    error: mixQuery.error || plantMixesQuery.error,

    updateMix: (input: MixUpdateInput) =>
      updateMixMut.mutateAsync({ mixId, ...input }),
    createPlantMix: (input: PlantMixCreateInput) =>
      createPlantMixMut.mutateAsync(input),
    updatePlantMix: (plantMixId: string, input: PlantMixUpdateInput) =>
      updatePlantMixMut.mutateAsync({ plantMixId, ...input }),
    deletePlantMix: (plantMixId: string) =>
      deletePlantMixMut.mutateAsync({ plantMixId }),
    replaceRecipe: (plantMixId: string, items: PlantMixMaterialInput[]) =>
      replaceRecipeMut.mutateAsync({ plantMixId, items }),
  };
}
