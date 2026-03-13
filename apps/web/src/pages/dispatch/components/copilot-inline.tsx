import type { SuggestionViewModel } from "@dcop/types";
import { Bot } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const toneBorder: Record<string, string> = {
  danger: "border-danger/30 bg-danger/5",
  warning: "border-warning/30 bg-warning/5",
  info: "border-info/30 bg-info/5",
  success: "border-info/30 bg-info/5",
  neutral: "border-border bg-muted/30",
};

export function CopilotInline({ suggestion }: { suggestion: SuggestionViewModel }) {
  return (
    <div className={cn("flex items-start gap-2.5 rounded border px-3 py-2", toneBorder[suggestion.priorityTone])}>
      <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-foreground/10">
        <Bot className="h-3 w-3 text-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{suggestion.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{suggestion.reasoning}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">{suggestion.confidenceLabel}</span>
        <Button size="sm" variant="outline" className="h-6 px-2 text-xs">
          Approve
        </Button>
        <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-muted-foreground">
          Dismiss
        </Button>
      </div>
    </div>
  );
}
