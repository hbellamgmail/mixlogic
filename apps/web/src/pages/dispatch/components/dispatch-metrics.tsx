import type { DispatchJobViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneText: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-info",
  success: "text-success",
  neutral: "text-foreground",
};

interface Metric {
  label: string;
  value: string;
  tone: string;
}

function deriveMetrics(jobs: DispatchJobViewModel[]): Metric[] {
  const activeJobs = jobs.filter((j) => j.timeGroup === "now").length;
  const atRisk = jobs.filter((j) => j.priority === "danger" || j.priority === "warning").length;
  const allTickets = jobs.flatMap((j) => j.orders.flatMap((o) => o.tickets));
  const inFlight = allTickets.filter((t) => t.stage !== "queued" && t.stage !== "complete").length;
  const pendingAi = jobs.reduce((n, j) => n + j.suggestions.length, 0);

  return [
    { label: "Active now", value: String(activeJobs), tone: "info" },
    { label: "At risk", value: String(atRisk), tone: atRisk > 0 ? "danger" : "success" },
    { label: "In flight", value: String(inFlight), tone: "info" },
    { label: "AI flags", value: String(pendingAi), tone: pendingAi > 0 ? "warning" : "success" },
  ];
}

export function DispatchMetrics({ jobs }: { jobs: DispatchJobViewModel[] }) {
  const metrics = deriveMetrics(jobs);

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
      {metrics.map((m) => (
        <div key={m.label} className="flex items-baseline gap-1.5">
          <span className={cn("text-lg font-semibold", toneText[m.tone])}>{m.value}</span>
          <span className="text-xs text-muted-foreground">{m.label}</span>
        </div>
      ))}
    </div>
  );
}
