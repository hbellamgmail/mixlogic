import type {
  AsphaltMixSpecs,
  ConcreteMixSpecs,
  Mix,
  MixConfigViewModel,
  MixCreateInput,
  MixUpdateInput,
  UiTone,
} from "@dcop/types";

import { trpc } from "@/lib/trpc";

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
    listPricePerUnit: mix.listPricePerUnit,
    priceLabel: mix.listPricePerUnit != null
      ? `$${mix.listPricePerUnit.toFixed(2)}/${mix.unitOfMeasure}`
      : null,
    unitOfMeasure: mix.unitOfMeasure,
    sortOrder: mix.sortOrder,
    lastUpdateLabel: formatLastUpdate(mix.updatedAt),
  };
}

export function useMixes() {
  const utils = trpc.useUtils();

  const mixesQuery = trpc.mix.list.useQuery();

  const createMix = trpc.mix.create.useMutation({
    onSuccess: () => utils.mix.list.invalidate(),
  });
  const updateMixMut = trpc.mix.update.useMutation({
    onSuccess: () => utils.mix.list.invalidate(),
  });
  const deleteMixMut = trpc.mix.delete.useMutation({
    onSuccess: () => utils.mix.list.invalidate(),
  });

  const mixes: MixConfigViewModel[] = (mixesQuery.data ?? []).map(mapMixToViewModel);

  return {
    mixes,
    isLoading: mixesQuery.isLoading,
    error: mixesQuery.error,
    addMix: (input: MixCreateInput) => createMix.mutateAsync(input),
    updateMix: (mixId: string, input: MixUpdateInput) =>
      updateMixMut.mutateAsync({ mixId, ...input }),
    deleteMix: (mixId: string) => deleteMixMut.mutateAsync({ mixId }),
  };
}
