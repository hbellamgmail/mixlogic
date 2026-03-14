import type { PlantOpsCardViewModel } from "@dcop/types";
import { AlertTriangle, Factory, Layers } from "lucide-react";

/** Summary bar at the top of the plant ops listing page. */
export function PlantOpsAggregateBar({ cards }: { cards: PlantOpsCardViewModel[] }) {
  const plantsOnline = cards.filter((c) => c.plant.status === "online").length;
  const totalLanesUp = cards.reduce((sum, c) => sum + c.lanesUp, 0);
  const totalLanes = cards.reduce((sum, c) => sum + c.lanesTotal, 0);
  const totalAlerts = cards.reduce((sum, c) => sum + c.suggestions.length, 0);

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Factory className="h-3 w-3" />
        <span className="font-medium text-foreground">{plantsOnline}</span> plants online
      </span>
      <span className="flex items-center gap-1.5">
        <Layers className="h-3 w-3" />
        <span className="font-medium text-foreground">{totalLanesUp}/{totalLanes}</span> lanes up
      </span>
      {totalAlerts > 0 && (
        <span className="flex items-center gap-1.5">
          <AlertTriangle className="h-3 w-3 text-warning" />
          <span className="font-medium text-foreground">{totalAlerts}</span> alerts active
        </span>
      )}
    </div>
  );
}
