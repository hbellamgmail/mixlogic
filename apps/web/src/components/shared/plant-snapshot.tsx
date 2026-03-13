import type { PlantViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { toneToBadgeVariant } from "@/lib/tone";

export function PlantSnapshot({ plant }: { plant: PlantViewModel }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{plant.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{plant.throughputLabel}</p>
        </div>
        <Badge variant={toneToBadgeVariant(plant.tone)}>{plant.queueLabel}</Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{plant.note}</p>
    </div>
  );
}
