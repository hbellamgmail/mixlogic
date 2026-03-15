import type { Area, AreaConfigViewModel, AreaCreateInput, AreaUpdateInput } from "@dcop/types";

import { trpc } from "@/lib/trpc";

const statusToneMap = {
  active: "success",
  inactive: "neutral",
} as const;

function mapAreaToViewModel(area: Area, plantCountByArea: Map<string, number>): AreaConfigViewModel {
  return {
    id: area.id,
    name: area.name,
    externalId: area.externalId,
    status: area.status,
    statusTone: statusToneMap[area.status],
    description: area.description,
    sortOrder: area.sortOrder,
    plantCount: plantCountByArea.get(area.id) ?? 0,
  };
}

export function useAreas() {
  const utils = trpc.useUtils();

  const areasQuery = trpc.area.list.useQuery();
  const plantsQuery = trpc.plantConfig.list.useQuery();

  const createArea = trpc.area.create.useMutation({
    onSuccess: () => utils.area.list.invalidate(),
  });
  const updateAreaMut = trpc.area.update.useMutation({
    onSuccess: () => utils.area.list.invalidate(),
  });
  const deleteAreaMut = trpc.area.delete.useMutation({
    onSuccess: () => utils.area.list.invalidate(),
  });

  // Build plant count lookup from plants query
  const plantCountByArea = new Map<string, number>();
  for (const plant of plantsQuery.data ?? []) {
    plantCountByArea.set(plant.areaId, (plantCountByArea.get(plant.areaId) ?? 0) + 1);
  }

  const areas: AreaConfigViewModel[] = (areasQuery.data ?? []).map((area) =>
    mapAreaToViewModel(area, plantCountByArea),
  );

  return {
    areas,
    isLoading: areasQuery.isLoading,
    error: areasQuery.error,
    addArea: (input: AreaCreateInput) => createArea.mutateAsync(input),
    updateArea: (areaId: string, input: AreaUpdateInput) =>
      updateAreaMut.mutateAsync({ areaId, ...input }),
    deleteArea: (areaId: string) => deleteAreaMut.mutateAsync({ areaId }),
  };
}
