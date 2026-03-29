import type { PlantCapacityViewModel } from "@dcop/types";
import { memo } from "react";

import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger/15 text-danger",
  warning: "bg-warning/15 text-warning",
  success: "bg-success/15 text-success",
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info/15 text-info",
};

export const PlantCapacityStrip = memo(function PlantCapacityStrip({ plants }: { plants: PlantCapacityViewModel[] }) {
  return (
    <div className="flex items-start gap-4 overflow-x-auto">
      {plants.map((plant) => (
        <div key={plant.plantId} className="min-w-0 shrink-0">
          <p className="mb-1 text-[11px] font-medium text-muted-foreground">{plant.plantName}</p>
          <div className="flex gap-1">
            {plant.slots.map((slot) => (
              <div
                key={slot.hourLabel}
                className={cn(
                  "flex flex-col items-center rounded px-1.5 py-1",
                  toneBg[slot.tone],
                  slot.isCurrent && "ring-1 ring-foreground/40",
                )}
                title={`${plant.plantName} · ${slot.hourLabel}: ${slot.loadCount}/${slot.capacity} loads`}
              >
                <span className="text-[11px] font-semibold leading-none">
                  {slot.loadCount}/{slot.capacity}
                </span>
                <span className="mt-0.5 text-[9px] leading-none opacity-70">{slot.hourLabel}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});
