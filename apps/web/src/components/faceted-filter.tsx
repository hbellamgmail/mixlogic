import { useMemo, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDimension {
  /** Unique key for this filter dimension (e.g. "status", "priority") */
  key: string;
  /** Display label (e.g. "Status", "Priority") */
  label: string;
  /** Available options */
  options: FilterOption[];
  /** Whether to show a search box inside the popover (useful for long lists) */
  searchable?: boolean;
}

/** Filter state: dimension key → set of selected values */
export type FilterState = Record<string, Set<string>>;

interface FacetedFilterProps {
  dimension: FilterDimension;
  selected: Set<string>;
  onToggle: (value: string) => void;
  onClear: () => void;
}

export function FacetedFilter({
  dimension,
  selected,
  onToggle,
  onClear,
}: FacetedFilterProps) {
  const [search, setSearch] = useState("");

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return dimension.options;
    const q = search.toLowerCase();
    return dimension.options.filter((o) => o.label.toLowerCase().includes(q));
  }, [dimension.options, search]);

  const count = selected.size;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-8 gap-1.5",
            count > 0 && "border-primary/50 bg-primary/5",
          )}
        >
          {dimension.label}
          {count > 0 && (
            <Badge
              variant="secondary"
              className="ml-0.5 h-5 min-w-[20px] rounded-full px-1.5 text-[10px] font-semibold"
            >
              {count}
            </Badge>
          )}
          <ChevronDown className="h-3.5 w-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-56 p-2" align="start">
        {/* Search within options */}
        {dimension.searchable && (
          <Input
            placeholder={`Search ${dimension.label.toLowerCase()}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-2 h-8 text-xs"
          />
        )}

        {/* Option list */}
        <div className="max-h-48 overflow-y-auto">
          {filteredOptions.length === 0 && (
            <p className="py-2 text-center text-xs text-muted-foreground">
              No matches
            </p>
          )}
          {filteredOptions.map((option) => {
            const isSelected = selected.has(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onToggle(option.value)}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
              >
                <Checkbox
                  checked={isSelected}
                  className="pointer-events-none"
                  tabIndex={-1}
                />
                <span className="flex-1 text-left">{option.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
              </button>
            );
          })}
        </div>

        {/* Clear button */}
        {count > 0 && (
          <div className="mt-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-full text-xs"
              onClick={onClear}
            >
              Clear filter
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ── Active filter chips ── */

interface FilterChipsProps {
  dimensions: FilterDimension[];
  filters: FilterState;
  onRemove: (dimensionKey: string, value: string) => void;
  onClearAll: () => void;
}

export function FilterChips({
  dimensions,
  filters,
  onRemove,
  onClearAll,
}: FilterChipsProps) {
  const chips: { dimensionKey: string; label: string; value: string }[] = [];
  for (const dim of dimensions) {
    const selected = filters[dim.key];
    if (!selected?.size) continue;
    for (const value of selected) {
      const option = dim.options.find((o) => o.value === value);
      chips.push({
        dimensionKey: dim.key,
        label: `${dim.label}: ${option?.label ?? value}`,
        value,
      });
    }
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <Badge
          key={`${chip.dimensionKey}-${chip.value}`}
          variant="secondary"
          className="gap-1 pl-2 pr-1"
        >
          <span className="text-xs">{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemove(chip.dimensionKey, chip.value)}
            className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20"
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-xs text-muted-foreground"
        onClick={onClearAll}
      >
        Clear all
      </Button>
    </div>
  );
}
