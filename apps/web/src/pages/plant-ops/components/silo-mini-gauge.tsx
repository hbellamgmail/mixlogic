import type { SiloViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

/** Compact silo gauge for the plant ops listing — name, bar, and percentage only. */
export function SiloMiniGauge({ silo }: { silo: SiloViewModel }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="w-16 shrink-0 truncate text-[11px] text-muted-foreground">
        {silo.materialName}
      </span>
      <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", toneBg[silo.tone])}
          style={{ width: `${silo.fillPct}%` }}
        />
      </div>
      <span className="text-[11px] font-medium text-muted-foreground">{silo.fillPct}%</span>
    </div>
  );
}
