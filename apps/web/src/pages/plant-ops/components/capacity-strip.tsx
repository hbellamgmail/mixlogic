import type { PlantCapacitySlotViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger/15 text-danger",
  warning: "bg-warning/15 text-warning",
  success: "bg-success/15 text-success",
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info/15 text-info",
};

export function CapacityStrip({ slots }: { slots: PlantCapacitySlotViewModel[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {slots.map((slot) => (
        <div
          key={slot.hourLabel}
          className={cn(
            "flex flex-col items-center rounded px-2.5 py-1.5",
            toneBg[slot.tone],
          )}
          title={`${slot.hourLabel}: ${slot.loadCount}/${slot.capacity} loads`}
        >
          <span className="text-xs font-semibold leading-none">
            {slot.loadCount}/{slot.capacity}
          </span>
          <span className="mt-0.5 text-[10px] leading-none opacity-70">{slot.hourLabel}</span>
        </div>
      ))}
    </div>
  );
}
