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

function deriveMetrics({
  needsTruckCount,
  lateCount,
  needsLoadsCount,
  inFlightCount,
}: {
  needsTruckCount: number;
  lateCount: number;
  needsLoadsCount: number;
  inFlightCount: number;
}): Metric[] {
  return [
    { label: "Needs truck", value: String(needsTruckCount), tone: needsTruckCount > 0 ? "danger" : "success" },
    { label: "Late", value: String(lateCount), tone: lateCount > 0 ? "warning" : "success" },
    { label: "Needs loads", value: String(needsLoadsCount), tone: needsLoadsCount > 0 ? "info" : "success" },
    { label: "In flight", value: String(inFlightCount), tone: "info" },
  ];
}

export function DispatchMetrics(props: {
  needsTruckCount: number;
  lateCount: number;
  needsLoadsCount: number;
  inFlightCount: number;
}) {
  const metrics = deriveMetrics(props);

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
