import type { LaneStatus, LaneViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const statusConfig: Record<LaneStatus, { label: string; dotClass: string }> = {
  active: { label: "Active", dotClass: "bg-success" },
  slow: { label: "Slow", dotClass: "bg-warning" },
  down: { label: "Down", dotClass: "bg-danger" },
};

export function LaneCard({ lane }: { lane: LaneViewModel }) {
  const config = statusConfig[lane.status];

  return (
    <div className="flex items-center gap-3 rounded border px-3 py-2">
      <span className={cn("h-2 w-2 shrink-0 rounded-full", config.dotClass)} />
      <span className="text-sm font-medium text-foreground">Lane {lane.laneNumber}</span>
      <span className="text-xs text-muted-foreground">{config.label}</span>
      <span className="ml-auto text-xs text-muted-foreground">
        {lane.currentCycleTimeMin !== null ? `${lane.currentCycleTimeMin}m cycle` : "---"}
      </span>
    </div>
  );
}
