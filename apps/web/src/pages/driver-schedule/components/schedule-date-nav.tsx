import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addDays, formatDateLabel, formatWeekTitle, getWeekDates } from "@/lib/date-utils";
import { localDateStr, offsetDateStr } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ScheduleDateNavProps {
  mode: "daily" | "weekly";
  selectedDate: string;
  timezone?: string | null;
  onDateChange: (date: string) => void;
}

export function ScheduleDateNav({ mode, selectedDate, timezone, onDateChange }: ScheduleDateNavProps) {
  const info = formatDateLabel(selectedDate);
  const today = localDateStr(timezone);
  const tomorrow = offsetDateStr(1, timezone);
  const currentWeek = getWeekDates(selectedDate);
  const currentWeekTitle = formatWeekTitle(currentWeek[0], currentWeek[6]);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => onDateChange(addDays(selectedDate, mode === "weekly" ? -7 : -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-[100px] text-center text-sm font-semibold text-foreground">
          {mode === "weekly" ? currentWeekTitle : `${info.dayLabel}, ${info.dateLabel}`}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => onDateChange(addDays(selectedDate, mode === "weekly" ? 7 : 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex gap-1">
        <Button
          variant={selectedDate === today ? "secondary" : "outline"}
          size="sm"
          className={cn("h-7 text-xs", selectedDate === today && "shadow-sm")}
          onClick={() => onDateChange(today)}
        >
          {mode === "weekly" ? "This Week" : "Today"}
        </Button>
        {mode === "daily" && (
          <Button
            variant={selectedDate === tomorrow ? "secondary" : "outline"}
            size="sm"
            className={cn("h-7 text-xs", selectedDate === tomorrow && "shadow-sm")}
            onClick={() => onDateChange(tomorrow)}
          >
            Tomorrow
          </Button>
        )}
      </div>
    </div>
  );
}
