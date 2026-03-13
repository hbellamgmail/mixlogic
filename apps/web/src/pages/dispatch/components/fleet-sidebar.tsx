import type { FleetSidebarSummaryViewModel, FleetSidebarTruckViewModel } from "@dcop/types";
import { Truck } from "lucide-react";

import { cn } from "@/lib/utils";

import { FleetSummaryBar } from "./fleet-summary-bar";

const toneDot: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

interface FleetGroup {
  label: string;
  trucks: FleetSidebarTruckViewModel[];
}

function groupTrucks(trucks: FleetSidebarTruckViewModel[]): FleetGroup[] {
  const order: { key: string; label: string }[] = [
    { key: "idle", label: "Available" },
    { key: "in_transit", label: "En route" },
    { key: "loading", label: "Loading" },
    { key: "at_plant", label: "At plant" },
    { key: "at_site", label: "At site" },
    { key: "pouring", label: "Pouring" },
    { key: "returning", label: "Returning" },
    { key: "down", label: "Down" },
  ];

  return order
    .map(({ key, label }) => ({
      label,
      trucks: trucks.filter((t) => t.stage === key),
    }))
    .filter((g) => g.trucks.length > 0);
}

function TruckRow({ truck }: { truck: FleetSidebarTruckViewModel }) {
  return (
    <div className="flex items-center gap-2 rounded px-2 py-1 transition-colors hover:bg-muted/50">
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", toneDot[truck.tone])} />
      <span className="text-xs font-medium text-foreground">{truck.name}</span>
      {truck.dotWarning && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" title="Approaching DOT hours limit" />
      )}
      {truck.assignedJobCode && (
        <span className="text-[11px] text-muted-foreground">{truck.assignedJobCode}</span>
      )}
      <span className="ml-auto text-[11px] text-muted-foreground">{truck.metricLabel}</span>
    </div>
  );
}

interface FleetSidebarProps {
  trucks: FleetSidebarTruckViewModel[];
  summary?: FleetSidebarSummaryViewModel;
}

export function FleetSidebar({ trucks, summary }: FleetSidebarProps) {
  const groups = groupTrucks(trucks);

  return (
    <div className="flex h-full flex-col border-l bg-card">
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <Truck className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Fleet
        </span>
        <span className="text-xs text-muted-foreground">({trucks.length})</span>
      </div>

      {/* Summary bar */}
      {summary && <FleetSummaryBar summary={summary} />}

      {/* Truck groups */}
      <div className="flex-1 space-y-3 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {group.label} ({group.trucks.length})
            </p>
            {group.trucks.map((truck) => (
              <TruckRow key={truck.id} truck={truck} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
