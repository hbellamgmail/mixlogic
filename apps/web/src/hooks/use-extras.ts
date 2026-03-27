import type { Extra, ExtraCatalogQueryInput, ExtraCreateInput, ExtraConfigViewModel, ExtraUpdateInput, UiTone } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate } from "@/lib/format";

const extraTypeLabels: Record<string, string> = {
  surcharge: "Surcharge",
  fee: "Fee",
  service: "Service",
};

const calcMethodLabels: Record<string, string> = {
  flat: "Flat",
  per_yd: "Per Yard",
  per_yd_under: "Per Yd Under",
  per_minute: "Per Minute",
  per_mile: "Per Mile",
  multiplier: "Multiplier",
  percentage: "Percentage",
};

const triggerLabels: Record<string, string> = {
  manual: "Manual",
  auto_quantity: "Auto: Quantity",
  auto_schedule: "Auto: Schedule",
  auto_duration: "Auto: Duration",
  auto_distance: "Auto: Distance",
};

const statusToneMap: Record<string, UiTone> = {
  active: "success",
  inactive: "neutral",
};

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatHour(h: number): string {
  if (h === 0) return "12 AM";
  if (h === 12) return "12 PM";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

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

function formatScheduleLabel(
  days: number[] | null,
  afterHour: number | null,
  beforeHour: number | null,
): string | null {
  const parts: string[] = [];
  if (days && days.length > 0 && days.length < 7) {
    parts.push(days.map((d) => dayNames[d]).join(", "));
  }
  if (afterHour != null && beforeHour != null) {
    parts.push(`${formatHour(afterHour)}–${formatHour(beforeHour)}`);
  } else if (afterHour != null) {
    parts.push(`after ${formatHour(afterHour)}`);
  } else if (beforeHour != null) {
    parts.push(`before ${formatHour(beforeHour)}`);
  }
  return parts.length > 0 ? parts.join(", ") : null;
}

function mapExtraToViewModel(extra: Extra): ExtraConfigViewModel {
  return {
    id: extra.id,
    code: extra.code,
    name: extra.name,
    externalId: extra.externalId,
    extraType: extra.extraType,
    extraTypeLabel: extraTypeLabels[extra.extraType] ?? extra.extraType,
    status: extra.status,
    statusTone: statusToneMap[extra.status] ?? "neutral",
    calcMethod: extra.calcMethod,
    calcMethodLabel: calcMethodLabels[extra.calcMethod] ?? extra.calcMethod,
    calcRate: extra.calcRate,
    calcRateLabel: formatCalcRate(extra.calcMethod, extra.calcRate),
    calcThreshold: extra.calcThreshold,
    calcThresholdLabel: formatCalcThreshold(extra.calcMethod, extra.calcThreshold),
    trigger: extra.trigger,
    triggerLabel: triggerLabels[extra.trigger] ?? extra.trigger,
    appliesOnDays: extra.appliesOnDays,
    appliesScheduleLabel: formatScheduleLabel(extra.appliesOnDays, extra.appliesAfterHour, extra.appliesBeforeHour),
    appliesAfterHour: extra.appliesAfterHour,
    appliesBeforeHour: extra.appliesBeforeHour,
    waivable: extra.waivable,
    sortOrder: extra.sortOrder,
    lastUpdateLabel: formatLastUpdate(extra.updatedAt),
  };
}

export function useExtras(catalogInput?: ExtraCatalogQueryInput) {
  const utils = trpc.useUtils();

  // Server-side paginated catalog query
  const catalogQuery = trpc.extra.listCatalog.useQuery(
    catalogInput ?? { page: 1, pageSize: 50 },
    {
      placeholderData: (previousData) => previousData,
      enabled: !!catalogInput,
    },
  );

  // Full list for summary metrics
  const allExtrasQuery = trpc.extra.list.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const createExtra = trpc.extra.create.useMutation({
    onSuccess: () => {
      utils.extra.list.invalidate();
      utils.extra.listCatalog.invalidate();
    },
  });
  const updateExtraMut = trpc.extra.update.useMutation({
    onSuccess: () => {
      utils.extra.list.invalidate();
      utils.extra.listCatalog.invalidate();
    },
  });
  const deleteExtraMut = trpc.extra.delete.useMutation({
    onSuccess: () => {
      utils.extra.list.invalidate();
      utils.extra.listCatalog.invalidate();
    },
  });

  const catalogItems: ExtraConfigViewModel[] = (catalogQuery.data?.items ?? []).map(mapExtraToViewModel);
  const allExtras: ExtraConfigViewModel[] = (allExtrasQuery.data ?? []).map(mapExtraToViewModel);

  return {
    extras: catalogInput ? catalogItems : allExtras,
    allExtras,
    // Pagination metadata from server
    page: catalogQuery.data?.page ?? 1,
    pageSize: catalogQuery.data?.pageSize ?? 50,
    totalItems: catalogQuery.data?.totalItems ?? 0,
    totalPages: catalogQuery.data?.totalPages ?? 1,
    hasPrevious: catalogQuery.data?.hasPrevious ?? false,
    hasNext: catalogQuery.data?.hasNext ?? false,
    isFetching: catalogQuery.isFetching,
    // Loading / error
    isLoading: catalogInput ? catalogQuery.isLoading : allExtrasQuery.isLoading,
    error: catalogQuery.error ?? allExtrasQuery.error,
    // Mutations
    addExtra: (input: ExtraCreateInput) => createExtra.mutateAsync(input),
    updateExtra: (extraId: string, input: ExtraUpdateInput) =>
      updateExtraMut.mutateAsync({ extraId, ...input }),
    deleteExtra: (extraId: string) => deleteExtraMut.mutateAsync({ extraId }),
  };
}
