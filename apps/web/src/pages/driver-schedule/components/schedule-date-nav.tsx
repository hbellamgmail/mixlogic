import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SCHEDULE_WEEK_DATES } from "@/mocks/data";

import { cn } from "@/lib/utils";

const DATE_LABELS: Record<string, { dayLabel: string; dateLabel: string }> = {
  "2026-03-10": { dayLabel: "Mon", dateLabel: "Mar 10" },
  "2026-03-11": { dayLabel: "Tue", dateLabel: "Mar 11" },
  "2026-03-12": { dayLabel: "Wed", dateLabel: "Mar 12" },
  "2026-03-13": { dayLabel: "Thu", dateLabel: "Mar 13" },
  "2026-03-14": { dayLabel: "Fri", dateLabel: "Mar 14" },
  "2026-03-15": { dayLabel: "Sat", dateLabel: "Mar 15" },
  "2026-03-16": { dayLabel: "Sun", dateLabel: "Mar 16" },
};

const TODAY = "2026-03-13";
const TOMORROW = "2026-03-14";

interface ScheduleDateNavProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
}

export function ScheduleDateNav({ selectedDate, onDateChange }: ScheduleDateNavProps) {
  const info = DATE_LABELS[selectedDate];
  const idx = SCHEDULE_WEEK_DATES.indexOf(selectedDate);

  const goPrev = () => {
    if (idx > 0) onDateChange(SCHEDULE_WEEK_DATES[idx - 1]);
  };
  const goNext = () => {
    if (idx < SCHEDULE_WEEK_DATES.length - 1) onDateChange(SCHEDULE_WEEK_DATES[idx + 1]);
  };

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={goPrev} disabled={idx <= 0}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-[100px] text-center text-sm font-semibold text-foreground">
          {info ? `${info.dayLabel}, ${info.dateLabel}` : selectedDate}
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={goNext} disabled={idx >= SCHEDULE_WEEK_DATES.length - 1}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex gap-1">
        <Button
          variant={selectedDate === TODAY ? "secondary" : "outline"}
          size="sm"
          className={cn("h-7 text-xs", selectedDate === TODAY && "shadow-sm")}
          onClick={() => onDateChange(TODAY)}
        >
          Today
        </Button>
        <Button
          variant={selectedDate === TOMORROW ? "secondary" : "outline"}
          size="sm"
          className={cn("h-7 text-xs", selectedDate === TOMORROW && "shadow-sm")}
          onClick={() => onDateChange(TOMORROW)}
        >
          Tomorrow
        </Button>
      </div>
    </div>
  );
}
