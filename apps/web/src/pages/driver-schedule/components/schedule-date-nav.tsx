import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addDays, formatDateLabel, getToday, getTomorrow } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

interface ScheduleDateNavProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
}

export function ScheduleDateNav({ selectedDate, onDateChange }: ScheduleDateNavProps) {
  const info = formatDateLabel(selectedDate);
  const today = getToday();
  const tomorrow = getTomorrow();

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onDateChange(addDays(selectedDate, -1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-[100px] text-center text-sm font-semibold text-foreground">
          {info.dayLabel}, {info.dateLabel}
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onDateChange(addDays(selectedDate, 1))}>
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
          Today
        </Button>
        <Button
          variant={selectedDate === tomorrow ? "secondary" : "outline"}
          size="sm"
          className={cn("h-7 text-xs", selectedDate === tomorrow && "shadow-sm")}
          onClick={() => onDateChange(tomorrow)}
        >
          Tomorrow
        </Button>
      </div>
    </div>
  );
}
