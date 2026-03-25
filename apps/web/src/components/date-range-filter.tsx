import { useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DatePreset {
  value: string;
  label: string;
}

interface DateRangeFilterProps {
  presets: DatePreset[];
  activePreset: string;
  startDate: string;
  endDate: string;
  onPresetClick: (preset: string) => void;
  onCustomDate: (field: "startDate" | "endDate", value: string) => void;
  helperText?: string;
}

/**
 * Compact date-range picker that matches the faceted filter visual style.
 * Shows the active preset label (or custom range) in a popover trigger,
 * with quick presets and custom date inputs inside the popover.
 */
export function DateRangeFilter({
  presets,
  activePreset,
  startDate,
  endDate,
  onPresetClick,
  onCustomDate,
  helperText,
}: DateRangeFilterProps) {
  const [open, setOpen] = useState(false);

  const activeLabel =
    presets.find((p) => p.value === activePreset)?.label ?? formatRangeLabel(startDate, endDate);

  function handlePreset(preset: string) {
    onPresetClick(preset);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 border-primary/50 bg-primary/5"
        >
          <Calendar className="h-3.5 w-3.5" />
          {activeLabel}
          <ChevronDown className="h-3.5 w-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto min-w-[16rem] p-3" align="start">
        {/* Presets */}
        <div className="grid grid-cols-2 gap-1">
          {presets.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => handlePreset(p.value)}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-left text-sm transition-colors",
                activePreset === p.value
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-accent",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Custom range */}
        <div className="mt-3 border-t pt-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Custom Range
          </p>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => onCustomDate("startDate", e.target.value)}
              className="h-8 min-w-0 flex-1 text-xs"
            />
            <span className="shrink-0 text-xs text-muted-foreground">&ndash;</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => onCustomDate("endDate", e.target.value)}
              className="h-8 min-w-0 flex-1 text-xs"
            />
          </div>
          {helperText && (
            <p className="mt-2 text-xs text-muted-foreground">{helperText}</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Format "Mar 14 – Mar 18" from YYYY-MM-DD strings */
function formatRangeLabel(start: string, end: string): string {
  const fmt = (s: string) => {
    const d = new Date(s + "T12:00:00");
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };
  if (start === end) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}
