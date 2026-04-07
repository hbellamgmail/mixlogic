import { useParams } from "react-router-dom";

import { AppShell } from "@/components/app-shell";
import { usePlantDashboard } from "@/hooks/use-plant-ops";
import { CopilotInline } from "@/pages/dispatch/components/copilot-inline";

import { CapacityStrip } from "./components/capacity-strip";
import { MaterialsSection } from "./components/materials-section";
import { PlantHeader } from "./components/plant-header";
import { ThroughputSection } from "./components/throughput-section";
import { TrucksSection } from "./components/trucks-section";

export function PlantDashboardPage() {
  const { id } = useParams();
  const { dashboard, isLoading, error } = usePlantDashboard(id);

  if (isLoading && !dashboard) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-sm">Loading plant dashboard…</p>
        </div>
      </AppShell>
    );
  }

  if (error || !dashboard) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-lg font-medium">Plant not found</p>
          <p className="text-sm">
            {error ? error.message : "No dashboard data available for this plant."}
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Plant header with 5 metric tiles */}
        <PlantHeader dashboard={dashboard} />

        {/* Copilot alerts — positioned above the detail grid for visibility */}
        {dashboard.suggestions.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Copilot alerts
            </h2>
            {dashboard.suggestions.map((s) => (
              <CopilotInline key={s.id} suggestion={s} />
            ))}
          </div>
        )}

        {/* Capacity strip — hourly load vs capacity */}
        <div className="space-y-2">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Capacity — next 8 hours
          </h2>
          <CapacityStrip slots={dashboard.capacity} />
        </div>

        {/* Two-column grid: throughput+trucks (left) | materials (right) */}
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-3">
            <ThroughputSection dashboard={dashboard} />
            <TrucksSection
              entries={dashboard.turnTimeEntries}
              avgTurnTimeMin={dashboard.avgTurnTimeMin}
              worstEntry={dashboard.worstTurnTimeEntry}
            />
          </div>
          <div className="lg:col-span-2">
            <MaterialsSection silos={dashboard.silos} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
