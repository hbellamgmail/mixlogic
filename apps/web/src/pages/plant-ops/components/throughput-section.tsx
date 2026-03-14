import type { PlantDashboardViewModel } from "@dcop/types";

import { LaneCard } from "./lane-card";

interface ThroughputSectionProps {
  dashboard: PlantDashboardViewModel;
}

export function ThroughputSection({ dashboard }: ThroughputSectionProps) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Throughput
      </h2>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Utilization</span>
          <span className="font-medium text-foreground">{dashboard.utilizationPct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-info transition-all"
            style={{ width: `${dashboard.utilizationPct}%` }}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        {dashboard.lanes.map((lane) => (
          <LaneCard key={lane.laneNumber} lane={lane} />
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {dashboard.plant.throughputLabel} current throughput
      </p>
    </div>
  );
}
