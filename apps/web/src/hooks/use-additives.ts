import type { Additive, AdditiveCreateInput, AdditiveConfigViewModel, AdditiveUpdateInput, Material, Mix, UiTone } from "@dcop/types";

import { trpc } from "@/lib/trpc";

const statusToneMap: Record<string, UiTone> = {
  active: "success",
  inactive: "neutral",
};

function formatLastUpdate(updatedAt: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(updatedAt).getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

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

export function useAdditives() {
  const utils = trpc.useUtils();

  const additivesQuery = trpc.additive.list.useQuery();
  const materialsQuery = trpc.material.list.useQuery();
  const mixesQuery = trpc.mix.list.useQuery();

  const createAdditive = trpc.additive.create.useMutation({
    onSuccess: () => utils.additive.list.invalidate(),
  });
  const updateAdditiveMut = trpc.additive.update.useMutation({
    onSuccess: () => utils.additive.list.invalidate(),
  });
  const deleteAdditiveMut = trpc.additive.delete.useMutation({
    onSuccess: () => utils.additive.list.invalidate(),
  });

  const materials: Material[] = materialsQuery.data ?? [];
  const mixes: Mix[] = mixesQuery.data ?? [];

  const materialMap: Record<string, string> = {};
  for (const m of materials) {
    materialMap[m.id] = m.name;
  }

  const additives: AdditiveConfigViewModel[] = (additivesQuery.data ?? []).map((a) =>
    mapAdditiveToViewModel(a, materialMap),
  );

  return {
    additives,
    materials,
    mixes,
    isLoading: additivesQuery.isLoading,
    error: additivesQuery.error,
    addAdditive: (input: AdditiveCreateInput) => createAdditive.mutateAsync(input),
    updateAdditive: (additiveId: string, input: AdditiveUpdateInput) =>
      updateAdditiveMut.mutateAsync({ additiveId, ...input }),
    deleteAdditive: (additiveId: string) => deleteAdditiveMut.mutateAsync({ additiveId }),
  };
}
