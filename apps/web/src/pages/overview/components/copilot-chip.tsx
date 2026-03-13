import type { CopilotStatusViewModel } from "@dcop/types";
import { Bot } from "lucide-react";

export function CopilotChip({ status }: { status: CopilotStatusViewModel }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border bg-card px-3 py-2">
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-foreground/10">
        <Bot className="h-3 w-3 text-foreground" />
      </div>
      <span className="text-xs text-muted-foreground">
        Monitoring {status.loadsMonitored} loads
      </span>
      <span className="hidden text-xs text-muted-foreground sm:inline">&middot;</span>
      <span className="text-xs font-medium text-foreground">
        {status.activeAlerts} alerts active
      </span>
      <span className="ml-auto text-xs text-muted-foreground">
        Updated {status.lastCheckLabel}
      </span>
    </div>
  );
}
