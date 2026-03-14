import type { TurnTimeEntryViewModel } from "@dcop/types";

import { TurnTimeRow } from "./turn-time-row";
import { TurnTimeSummary } from "./turn-time-summary";

interface TrucksSectionProps {
  entries: TurnTimeEntryViewModel[];
  avgTurnTimeMin: number;
  worstEntry: TurnTimeEntryViewModel | null;
}

export function TrucksSection({ entries, avgTurnTimeMin, worstEntry }: TrucksSectionProps) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Turn times
      </h2>

      <TurnTimeSummary avgTurnTimeMin={avgTurnTimeMin} worstEntry={worstEntry} entries={entries} />

      <div className="flex items-center gap-3 px-2 text-[11px] font-medium text-muted-foreground">
        <span className="w-12 shrink-0">Truck</span>
        <span className="w-14 shrink-0">Arrival</span>
        <span className="w-10 shrink-0 text-right">Queue</span>
        <span className="w-10 shrink-0 text-right">Batch</span>
        <span className="w-10 shrink-0 text-right">Depart</span>
        <span className="ml-auto w-12 shrink-0 text-right">Total</span>
      </div>

      <div className="divide-y">
        {entries.map((entry) => (
          <TurnTimeRow key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}
