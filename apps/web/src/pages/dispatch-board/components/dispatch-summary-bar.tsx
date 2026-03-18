import { cn } from "@/lib/utils";

interface SummaryProps {
  summary: {
    total: number;
    available: number;
    loading: number;
    enRoute: number;
    onSite: number;
    returning: number;
    down: number;
    pendingTickets: number;
  };
}

const items = [
  { key: "available", label: "Available", tone: "bg-success" },
  { key: "loading", label: "Loading", tone: "bg-warning" },
  { key: "enRoute", label: "En Route", tone: "bg-info" },
  { key: "onSite", label: "On Site", tone: "bg-info" },
  { key: "returning", label: "Returning", tone: "bg-info" },
  { key: "down", label: "Down", tone: "bg-danger" },
] as const;

export function DispatchSummaryBar({ summary }: SummaryProps) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs">
      <div className="flex items-center gap-1.5">
        <span className="font-medium text-foreground">{summary.total}</span>
        <span className="text-muted-foreground">trucks</span>
      </div>
      <div className="h-4 w-px bg-border" />
      {items.map((item) => {
        const count = summary[item.key as keyof typeof summary] as number;
        if (count === 0) return null;
        return (
          <div key={item.key} className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", item.tone)} />
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-medium text-foreground">{count}</span>
          </div>
        );
      })}
      {summary.pendingTickets > 0 && (
        <>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-warning">{summary.pendingTickets}</span>
            <span className="text-muted-foreground">tickets awaiting dispatch</span>
          </div>
        </>
      )}
    </div>
  );
}
