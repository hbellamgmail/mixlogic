import type { AttentionItemViewModel } from "@dcop/types";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

const toneDotColor: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

const toneUrgencyColor: Record<string, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-muted-foreground",
  success: "text-muted-foreground",
  neutral: "text-muted-foreground",
};

export function AttentionList({ items }: { items: AttentionItemViewModel[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="text-sm font-medium text-foreground">All clear</p>
        <p className="mt-1 text-sm text-muted-foreground">Nothing needs your attention right now.</p>
      </div>
    );
  }

  return (
    <div className="divide-y rounded-lg border">
      {items.map((item) => (
        <Link
          key={item.id}
          className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
          to={item.href}
        >
          <span
            className={cn("h-2 w-2 shrink-0 rounded-full", toneDotColor[item.tone] ?? toneDotColor.neutral)}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{item.title}</p>
            <p className="text-sm text-muted-foreground">{item.detail}</p>
          </div>
          {item.urgencyLabel && (
            <span className={cn("shrink-0 text-xs font-medium", toneUrgencyColor[item.tone])}>
              {item.urgencyLabel}
            </span>
          )}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      ))}
    </div>
  );
}
