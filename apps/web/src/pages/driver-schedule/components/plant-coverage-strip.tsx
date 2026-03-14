import type { PlantCoverageViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

const toneText: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-foreground",
  success: "text-success",
  neutral: "text-muted-foreground",
};

export function PlantCoverageStrip({ coverage }: { coverage: PlantCoverageViewModel[] }) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Plant Coverage
      </h2>

      <div className="space-y-2.5">
        {coverage.map((c) => {
          const pct = c.driversNeeded > 0
            ? Math.min(100, (c.driversAssigned / c.driversNeeded) * 100)
            : 100;
          const gapLabel = c.gap > 0 ? `+${c.gap}` : String(c.gap);

          return (
            <div key={c.plantName} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm font-medium text-foreground">{c.plantName}</span>
              <span className="w-14 shrink-0 text-xs text-muted-foreground">Need {c.driversNeeded}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", toneBg[c.tone])}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-20 shrink-0 text-xs text-muted-foreground">
                Assigned {c.driversAssigned}
              </span>
              <span className={cn("w-8 shrink-0 text-right text-xs font-medium", toneText[c.tone])}>
                {c.gap === 0 ? "0" : gapLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
