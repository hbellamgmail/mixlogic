import type { PlantOpsCardViewModel } from "@dcop/types";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";
import { CopilotInline } from "@/pages/dispatch/components/copilot-inline";

import { CapacityStrip } from "./capacity-strip";
import { PlantOpsMetricRow } from "./plant-ops-metric-row";
import { SiloMiniGauge } from "./silo-mini-gauge";

const toneDot: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

const statusBadge: Record<string, { label: string; cls: string }> = {
  online: { label: "Online", cls: "bg-success/15 text-success" },
  maintenance: { label: "Maintenance", cls: "bg-warning/15 text-warning" },
  offline: { label: "Offline", cls: "bg-danger/15 text-danger" },
};

/** Rich plant comparison card for the /plant-ops listing page. */
export function PlantOpsCard({ card }: { card: PlantOpsCardViewModel }) {
  const { plant } = card;
  const sb = statusBadge[plant.status] ?? statusBadge.offline;

  return (
    <Link
      to={`/plant-ops/${plant.id}`}
      className="block rounded-xl border bg-card shadow-card transition-colors hover:bg-muted/30"
    >
      <div className="space-y-3 p-5">
        {/* Header row */}
        <div className="flex items-center gap-2.5">
          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", toneDot[plant.tone])} />
          <h2 className="text-sm font-semibold text-foreground">{plant.name}</h2>
          <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", sb.cls)}>
            {sb.label}
          </span>
        </div>

        {/* Metric row */}
        <PlantOpsMetricRow
          lanesUp={card.lanesUp}
          lanesTotal={card.lanesTotal}
          utilizationPct={card.utilizationPct}
          throughputYdHr={card.throughputYdHr}
          trucksOnYard={card.trucksOnYard}
          avgTurnTimeMin={card.avgTurnTimeMin}
        />

        {/* Mini silo gauges */}
        <div className="flex flex-wrap gap-x-6 gap-y-1.5">
          {card.silos.map((silo) => (
            <SiloMiniGauge key={silo.id} silo={silo} />
          ))}
        </div>

        {/* Capacity strip */}
        <CapacityStrip slots={card.capacity} />

        {/* Copilot alerts */}
        {card.suggestions.length > 0 && (
          <div
            className="space-y-1.5"
            onClick={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") e.preventDefault();
            }}
          >
            {card.suggestions.map((s) => (
              <CopilotInline key={s.id} suggestion={s} />
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
