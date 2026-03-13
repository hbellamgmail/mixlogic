import type { TruckViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { toneToBadgeVariant } from "@/lib/tone";

export function FleetSnapshot({ truck }: { truck: TruckViewModel }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{truck.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{truck.driverName}</p>
        </div>
        <Badge variant={toneToBadgeVariant(truck.tone)}>{truck.assignedJobCode}</Badge>
      </div>
      <p className="mt-3 text-sm text-foreground">{truck.locationLabel}</p>
      <p className="mt-1 text-sm text-muted-foreground">{truck.etaLabel}</p>
    </div>
  );
}
