import { useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatDateLabel } from "@/lib/date-utils";

interface DemandGridProps {
  plants: { id: string; name: string }[];
  weekDates: string[];
  demandsByPlantDate: Map<string, Map<string, number>>;
  assignedByPlantDate: Map<string, Map<string, number>>;
  onUpsertDemand: (plantId: string, date: string, workersNeeded: number) => void;
}

function DemandCell({
  value,
  onSave,
}: {
  value: number;
  onSave: (n: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  const commit = () => {
    const num = parseInt(draft, 10);
    if (!isNaN(num) && num >= 0 && num !== value) {
      onSave(num);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <Input
        type="number"
        min={0}
        className="h-7 w-14 text-center text-xs"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
        autoFocus
      />
    );
  }

  return (
    <button
      className={cn(
        "h-7 w-14 rounded border text-center text-xs font-medium",
        value > 0 ? "bg-card text-foreground hover:bg-muted" : "bg-muted text-muted-foreground hover:bg-card",
      )}
      onClick={() => { setDraft(String(value)); setEditing(true); }}
    >
      {value}
    </button>
  );
}

export function DemandGrid({
  plants,
  weekDates,
  demandsByPlantDate,
  assignedByPlantDate,
  onUpsertDemand,
}: DemandGridProps) {
  if (plants.length === 0) return null;

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Weekly Coverage
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="px-2 py-1 text-left font-medium">Plant</th>
              {weekDates.map((d) => {
                const label = formatDateLabel(d);
                return (
                  <th key={d} className="px-2 py-1 text-center font-medium">
                    {label.dayLabel}
                    <br />
                    <span className="text-xs">{label.dateLabel}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y">
            {plants.map((plant) => {
              const dateDemands = demandsByPlantDate.get(plant.id);
              const dateAssignments = assignedByPlantDate.get(plant.id);
              return (
                <tr key={plant.id}>
                  <td className="px-2 py-1 text-xs font-medium">{plant.name}</td>
                  {weekDates.map((date) => {
                    const value = dateDemands?.get(date) ?? 0;
                    const assigned = dateAssignments?.get(date) ?? 0;
                    const gap = assigned - value;
                    return (
                      <td key={date} className="px-2 py-1 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <DemandCell
                            value={value}
                            onSave={(n) => onUpsertDemand(plant.id, date, n)}
                          />
                          <span
                            className={cn(
                              "text-xs font-medium",
                              gap >= 0 ? "text-success" : gap === -1 ? "text-warning" : "text-danger",
                            )}
                          >
                            {assigned} assigned
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
