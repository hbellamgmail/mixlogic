import { useState } from "react";
import type { PlantCoverageViewModel } from "@dcop/types";
import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

const toneText: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-foreground",
  success: "text-success",
  neutral: "text-muted-foreground",
};

interface PlantCoverageStripProps {
  coverage: PlantCoverageViewModel[];
  plants: { id: string; name: string }[];
  onEditDemand?: (plantId: string, workersNeeded: number) => void;
}

function DemandEditor({ plantId, current, onSave }: { plantId: string; current: number; onSave: (plantId: string, value: number) => void }) {
  const [value, setValue] = useState(String(current));
  const [open, setOpen] = useState(false);

  const handleSave = () => {
    const num = parseInt(value, 10);
    if (!isNaN(num) && num >= 0) {
      onSave(plantId, num);
      setOpen(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="ml-1 text-muted-foreground hover:text-foreground">
          <Pencil className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-40 p-2" align="start">
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            className="h-7 text-xs"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            autoFocus
          />
          <Button size="sm" className="h-7 text-xs" onClick={handleSave}>
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function PlantCoverageStrip({ coverage, plants, onEditDemand }: PlantCoverageStripProps) {
  if (plants.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Plant Coverage
        </h2>
        <p className="mt-2 text-xs text-muted-foreground">No plants available for scheduling.</p>
      </div>
    );
  }

  const coverageByPlant = new Map(coverage.map((item) => [item.plantId, item]));
  const rows = plants.map((plant) => {
    const item = coverageByPlant.get(plant.id);
    return item ?? {
      plantId: plant.id,
      plantName: plant.name,
      driversNeeded: 0,
      driversAssigned: 0,
      gap: 0,
      tone: "success" as const,
    };
  });

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Plant Coverage
      </h2>

      <div className="space-y-2.5">
        {rows.map((c) => {
          const pct = c.driversNeeded > 0
            ? Math.min(100, (c.driversAssigned / c.driversNeeded) * 100)
            : 100;
          const gapLabel = c.gap > 0 ? `+${c.gap}` : String(c.gap);

          return (
            <div key={c.plantId} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm font-medium text-foreground">{c.plantName}</span>
              <span className="flex w-14 shrink-0 items-center text-xs text-muted-foreground">
                Need {c.driversNeeded}
                {onEditDemand && (
                  <DemandEditor plantId={c.plantId} current={c.driversNeeded} onSave={onEditDemand} />
                )}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", toneBg[c.tone])}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-20 shrink-0 text-xs text-muted-foreground">
                Assigned {c.driversAssigned}
              </span>
              <span className={cn("w-8 shrink-0 text-right text-xs font-medium", toneText[c.tone])}>
                {c.gap === 0 ? "0" : gapLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
