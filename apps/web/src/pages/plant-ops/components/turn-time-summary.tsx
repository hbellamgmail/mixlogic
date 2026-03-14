import type { TurnTimeEntryViewModel } from "@dcop/types";
import { Clock, Timer, Users } from "lucide-react";

import { cn } from "@/lib/utils";

const toneText: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-info",
  success: "text-success",
  neutral: "text-muted-foreground",
};

interface TurnTimeSummaryProps {
  avgTurnTimeMin: number;
  worstEntry: TurnTimeEntryViewModel | null;
  entries: TurnTimeEntryViewModel[];
}

export function TurnTimeSummary({ avgTurnTimeMin, worstEntry, entries }: TurnTimeSummaryProps) {
  const avgQueueMin =
    entries.length > 0
      ? Math.round(entries.reduce((sum, e) => sum + e.queueWaitMin, 0) / entries.length)
      : 0;

  const avgTone = avgTurnTimeMin > 22 ? "danger" : avgTurnTimeMin > 16 ? "warning" : "success";

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-md bg-muted/40 px-3 py-2 text-xs">
      <span className="flex items-center gap-1.5">
        <Timer className="h-3 w-3 text-muted-foreground" />
        <span className="text-muted-foreground">Avg turn:</span>
        <span className={cn("font-medium", toneText[avgTone])}>{avgTurnTimeMin}m</span>
      </span>
      {worstEntry && (
        <span className="flex items-center gap-1.5">
          <Clock className="h-3 w-3 text-muted-foreground" />
          <span className="text-muted-foreground">Longest:</span>
          <span className={cn("font-medium", toneText[worstEntry.tone])}>
            {worstEntry.totalTurnMin}m ({worstEntry.truckCode})
          </span>
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <Users className="h-3 w-3 text-muted-foreground" />
        <span className="text-muted-foreground">Queue avg:</span>
        <span className="font-medium text-foreground">{avgQueueMin}m</span>
      </span>
    </div>
  );
}
