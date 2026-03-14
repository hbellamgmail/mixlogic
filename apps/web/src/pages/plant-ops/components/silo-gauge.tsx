import type { SiloViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

export function SiloGauge({ silo }: { silo: SiloViewModel }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">{silo.materialName}</span>
        <span className="text-xs font-medium text-muted-foreground">{silo.fillPct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", toneBg[silo.tone])}
          style={{ width: `${silo.fillPct}%` }}
        />
      </div>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>{silo.tonsRemaining}t remaining</span>
        <span>&middot;</span>
        <span>{silo.burnRateTonsPerHr}t/hr burn</span>
        <span>&middot;</span>
        <span className={cn(silo.runwayHours < 6 ? "font-medium text-warning" : "")}>
          {silo.runwayHours}h runway
        </span>
        {silo.deliveryEta && (
          <>
            <span>&middot;</span>
            <span className="font-medium text-success">Delivery {silo.deliveryEta}</span>
          </>
        )}
      </div>
    </div>
  );
}
