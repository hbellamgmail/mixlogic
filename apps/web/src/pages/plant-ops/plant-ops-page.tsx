import { useMemo } from "react";

import { AppShell } from "@/components/app-shell";
import { useMockData } from "@/hooks/use-mock-data";

import { PlantOpsAggregateBar } from "./components/plant-ops-aggregate-bar";
import { PlantOpsCard } from "./components/plant-ops-card";

/** Severity sort order: danger first, then warning, then everything else. */
const tonePriority: Record<string, number> = {
  danger: 0,
  warning: 1,
  info: 2,
  success: 3,
  neutral: 4,
};

export function PlantOpsPage() {
  const data = useMockData();

  const sorted = useMemo(() => {
    return [...data.plantOpsCards].sort((a, b) => {
      const pa = tonePriority[a.plant.tone] ?? 4;
      const pb = tonePriority[b.plant.tone] ?? 4;
      if (pa !== pb) return pa - pb;
      return a.plant.name.localeCompare(b.plant.name);
    });
  }, [data.plantOpsCards]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Plant Operations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare plant health, capacity, and materials across your operation.
          </p>
        </div>

        <PlantOpsAggregateBar cards={data.plantOpsCards} />

        <div className="space-y-4">
          {sorted.map((card) => (
            <PlantOpsCard key={card.plant.id} card={card} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
