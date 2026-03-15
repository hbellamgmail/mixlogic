import type { Extra, ExtraCreateInput, ExtraConfigViewModel, ExtraUpdateInput, UiTone } from "@dcop/types";

import { trpc } from "@/lib/trpc";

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

export function useExtras() {
  const utils = trpc.useUtils();

  const extrasQuery = trpc.extra.list.useQuery();

  const createExtra = trpc.extra.create.useMutation({
    onSuccess: () => utils.extra.list.invalidate(),
  });
  const updateExtraMut = trpc.extra.update.useMutation({
    onSuccess: () => utils.extra.list.invalidate(),
  });
  const deleteExtraMut = trpc.extra.delete.useMutation({
    onSuccess: () => utils.extra.list.invalidate(),
  });

  const extras: ExtraConfigViewModel[] = (extrasQuery.data ?? []).map(mapExtraToViewModel);

  return {
    extras,
    isLoading: extrasQuery.isLoading,
    error: extrasQuery.error,
    addExtra: (input: ExtraCreateInput) => createExtra.mutateAsync(input),
    updateExtra: (extraId: string, input: ExtraUpdateInput) =>
      updateExtraMut.mutateAsync({ extraId, ...input }),
    deleteExtra: (extraId: string) => deleteExtraMut.mutateAsync({ extraId }),
  };
}
