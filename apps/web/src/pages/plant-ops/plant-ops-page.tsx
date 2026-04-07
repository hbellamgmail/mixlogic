import { useMemo } from "react";

import { AppShell } from "@/components/app-shell";
import { usePlantOpsCards } from "@/hooks/use-plant-ops";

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
  const { cards, isLoading, error } = usePlantOpsCards();

  const sorted = useMemo(() => {
    return [...cards].sort((a, b) => {
      const pa = tonePriority[a.plant.tone] ?? 4;
      const pb = tonePriority[b.plant.tone] ?? 4;
      if (pa !== pb) return pa - pb;
      return a.plant.name.localeCompare(b.plant.name);
    });
  }, [cards]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Plant Operations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare plant health, capacity, and materials across your operation.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            Failed to load plant operations: {error.message}
          </div>
        )}

        {isLoading && cards.length === 0 ? (
          <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            Loading plant operations…
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
            No plants configured for this tenant.
          </div>
        ) : (
          <>
            <PlantOpsAggregateBar cards={cards} />
            <div className="space-y-4">
              {sorted.map((card) => (
                <PlantOpsCard key={card.plant.id} card={card} />
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
