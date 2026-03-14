import type { PlantDashboardViewModel } from "@dcop/types";
import type { LucideIcon } from "lucide-react";
import { Activity, ArrowLeft, Clock, Factory, Gauge, Settings, Timer } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

const statusBadge: Record<string, { label: string; cls: string }> = {
  online: { label: "Online", cls: "bg-success/15 text-success" },
  maintenance: { label: "Maintenance", cls: "bg-warning/15 text-warning" },
  offline: { label: "Offline", cls: "bg-danger/15 text-danger" },
};

interface PlantHeaderProps {
  dashboard: PlantDashboardViewModel;
}

export function PlantHeader({ dashboard }: PlantHeaderProps) {
  const { plant, lanesUp, lanesTotal, batchesToday, avgCycleTimeMin, utilizationPct, yardsBatchedToday, avgTurnTimeMin } = dashboard;
  const sb = statusBadge[plant.status] ?? statusBadge.offline;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Button asChild size="icon" variant="ghost" className="h-8 w-8">
          <Link to="/plant-ops">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <Factory className="h-5 w-5 text-muted-foreground" />
        <h1 className="text-lg font-semibold text-foreground">{plant.name}</h1>
        <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${sb.cls}`}>{sb.label}</span>
        <span className="text-sm text-muted-foreground">{lanesUp}/{lanesTotal} lanes</span>
        <div className="flex-1" />
        <Button asChild size="sm" variant="outline">
          <Link to={`/plants/${plant.id}/settings`}>
            <Settings className="mr-1.5 h-3.5 w-3.5" />
            Settings
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <MetricTile label="Batches today" value={String(batchesToday)} icon={Activity} />
        <MetricTile label="Avg cycle time" value={`${avgCycleTimeMin}m`} icon={Clock} />
        <MetricTile label="Utilization" value={`${utilizationPct}%`} icon={Gauge} />
        <MetricTile label="Yards batched" value={String(yardsBatchedToday)} icon={Factory} />
        <MetricTile label="Avg turn time" value={`${avgTurnTimeMin}m`} icon={Timer} />
      </div>
    </div>
  );
}

function MetricTile({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
      </div>
      <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
    </div>
  );
}
