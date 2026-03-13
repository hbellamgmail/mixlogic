import type { CopilotDecision, SuggestionViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { formatDecision } from "@/lib/tone";

interface DecisionEntry {
  itemId: string;
  action: CopilotDecision;
  timestamp: string;
  item: SuggestionViewModel;
}

export function DecisionHistory({ entries }: { entries: DecisionEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="text-sm font-medium text-foreground">No decisions yet</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Approve or dismiss an item to populate the audit trail.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {entries.map((entry) => (
        <div key={`${entry.itemId}-${entry.action}`} className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">{entry.item.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{entry.timestamp}</p>
            </div>
            <Badge variant="secondary">{formatDecision(entry.action)}</Badge>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{entry.item.recommendedAction}</p>
        </div>
      ))}
    </div>
  );
}
