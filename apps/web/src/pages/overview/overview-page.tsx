import { Calendar, Clock, Package } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { useMockData } from "@/hooks/use-mock-data";
import { cn } from "@/lib/utils";

import { AttentionList } from "./components/attention-list";
import { CopilotChip } from "./components/copilot-chip";
import { FleetPulse } from "./components/fleet-pulse";
import { MiniStatus } from "./components/mini-status";

const toneColor: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-info",
  success: "text-success",
  neutral: "text-foreground",
};

export function OverviewPage() {
  const data = useMockData();

  const healthyJobs = data.jobs.filter((j) => j.priority === "success" || j.priority === "info").length;
  const healthyPlants = data.plants.filter((p) => p.tone === "success" || p.tone === "info").length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Section 1 — Shift context header */}
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {data.shiftContext.greeting}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {data.shiftContext.dateLabel}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {data.shiftContext.timeRemainingLabel}
            </span>
            <span className="flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5" />
              {data.shiftContext.loadsRemainingLabel}
            </span>
          </div>
        </div>

        {/* Section 2 — Fleet pulse bar */}
        <div className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Fleet pulse
          </h2>
          <FleetPulse segments={data.fleetPulse} />
        </div>

        {/* Section 3 — Enriched KPI cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.enrichedMetrics.map((metric) => (
            <div key={metric.label} className="rounded-lg border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
              <p className={cn("mt-1 text-2xl font-semibold", toneColor[metric.tone] ?? "text-foreground")}>
                {metric.value}
              </p>
              {metric.delta && (
                <p className="mt-0.5 text-xs text-muted-foreground">{metric.delta}</p>
              )}
              {metric.context && (
                <p className="mt-0.5 text-xs text-muted-foreground">{metric.context}</p>
              )}
            </div>
          ))}
        </div>

        {/* Section 4 — Copilot status chip */}
        <CopilotChip status={data.copilotStatus} />

        {/* Section 5 — Attention list */}
        <div className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Needs your attention
          </h2>
          <AttentionList items={data.attentionItems} />
        </div>

        {/* Section 6 — Plant & fleet mini-status */}
        <MiniStatus plants={data.plantsMini} fleet={data.fleetSummary} />

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          {healthyJobs} jobs on track &middot; {healthyPlants} plants healthy
        </p>
      </div>
    </AppShell>
  );
}
