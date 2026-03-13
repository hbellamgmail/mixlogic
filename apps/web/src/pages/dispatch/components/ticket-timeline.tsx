import type { TimelineTicketViewModel } from "@dcop/types";

import { cn } from "@/lib/utils";

const toneDot: Record<string, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  neutral: "bg-muted-foreground",
};

const AXIS_HOURS = [0, 60, 120, 180] as const;
const AXIS_LABELS = ["Now", "+1h", "+2h", "+3h"] as const;

export function TicketTimeline({ tickets }: { tickets: TimelineTicketViewModel[] }) {
  return (
    <div className="shrink-0 border-t px-4 py-2 md:px-6 lg:px-8">
      <div className="relative h-6">
        {/* Axis line */}
        <div className="absolute left-0 right-0 top-1/2 h-px bg-border" />

        {/* Hour markers */}
        {AXIS_HOURS.map((min, i) => {
          const pct = (min / 180) * 100;
          return (
            <div
              key={min}
              className="absolute top-0 flex h-full flex-col items-center"
              style={{ left: `${pct}%` }}
            >
              <div className="h-full w-px bg-border" />
              <span className="absolute -bottom-3.5 text-[9px] text-muted-foreground">
                {AXIS_LABELS[i]}
              </span>
            </div>
          );
        })}

        {/* Ticket dots */}
        {tickets.map((t, i) => {
          const pct = Math.min((t.minutesFromNow / 180) * 100, 100);
          // Stagger vertically to reduce overlap
          const yOffset = (i % 3) * 6 - 3;
          return (
            <div
              key={t.ticketId}
              className={cn("absolute h-[6px] w-[6px] rounded-full", toneDot[t.tone])}
              style={{
                left: `${pct}%`,
                top: `calc(50% + ${yOffset}px - 3px)`,
              }}
              title={t.tooltipLabel}
            />
          );
        })}
      </div>
    </div>
  );
}
