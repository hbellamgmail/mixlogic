import type { TurnTimeEntryViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneText: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-foreground",
  success: "text-foreground",
  neutral: "text-foreground",
};

export function TurnTimeRow({ entry }: { entry: TurnTimeEntryViewModel }) {
  return (
    <div className="flex items-center gap-3 px-2 py-1.5 text-sm">
      <span className="w-12 shrink-0 font-medium text-foreground">{entry.truckCode}</span>
      <span className="w-14 shrink-0 text-xs text-muted-foreground">{entry.arrivalTime}</span>
      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground">{entry.queueWaitMin}m</span>
      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground">{entry.batchMin}m</span>
      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground">{entry.departLagMin}m</span>
      <span className={cn("ml-auto w-12 shrink-0 text-right text-xs font-medium", toneText[entry.tone])}>
        {entry.totalTurnMin}m
      </span>
    </div>
  );
}
