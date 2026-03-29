import type { FleetPulseSegment } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneDot: Record<string, string> = {
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-muted-foreground",
};

export function FleetPulse({ segments }: { segments: FleetPulseSegment[] }) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="space-y-2">
      {/* Bar */}
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {segments.map((seg) => (
          <div
            key={seg.status}
            className={cn("transition-all", toneDot[seg.tone] ?? "bg-muted-foreground")}
            style={{ width: total > 0 ? `${(seg.count / total) * 100}%` : "0%" }}
          />
        ))}
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((seg) => (
          <div key={seg.status} className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", toneDot[seg.tone])} />
            <span className="text-xs text-muted-foreground">
              {seg.count} {seg.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
