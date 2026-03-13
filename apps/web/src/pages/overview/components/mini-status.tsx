import type { FleetSummaryViewModel, PlantMiniViewModel } from "@dcop/types";
import { Factory, Truck } from "lucide-react";

import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

function PlantRow({ plant }: { plant: PlantMiniViewModel }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn("h-1.5 w-1.5 rounded-full", toneBg[plant.tone])} />
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{plant.name}</span>
      <span className="text-xs text-muted-foreground">{plant.queueCount} queue</span>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", toneBg[plant.tone])}
          style={{ width: `${plant.cementPct}%` }}
        />
      </div>
      <span className="w-8 text-right text-xs text-muted-foreground">{plant.cementPct}%</span>
    </div>
  );
}

export function MiniStatus({
  plants,
  fleet,
}: {
  plants: PlantMiniViewModel[];
  fleet: FleetSummaryViewModel;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Plants */}
      <div className="space-y-3 rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Factory className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Plants</h3>
        </div>
        <div className="space-y-2.5">
          {plants.map((p) => (
            <PlantRow key={p.id} plant={p} />
          ))}
        </div>
      </div>

      {/* Fleet */}
      <div className="space-y-3 rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Fleet — {fleet.total} trucks
          </h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <FleetStat label="En route" value={fleet.enRoute} tone="info" />
          <FleetStat label="Loading" value={fleet.loading} tone="success" />
          <FleetStat label="At plant" value={fleet.atPlant} tone="neutral" />
          <FleetStat label="Idle" value={fleet.idle} tone="warning" />
          <FleetStat label="Down" value={fleet.down} tone="danger" />
        </div>
      </div>
    </div>
  );
}

function FleetStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn("h-2 w-2 rounded-full", toneBg[tone])} />
      <span className="text-sm font-medium text-foreground">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
