import { useCallback } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  FacetedFilter,
  FilterChips,
  type FilterDimension,
  type FilterState,
} from "@/components/faceted-filter";

interface FilterBarProps {
  /** Filter dimensions to render (order determines display order) */
  dimensions: FilterDimension[];
  /** Current filter state */
  filters: FilterState;
  /** Called when filter state changes */
  onFiltersChange: (filters: FilterState) => void;
  /** Current search query */
  searchQuery: string;
  /** Called when search query changes */
  onSearchChange: (query: string) => void;
  /** Search placeholder text */
  searchPlaceholder?: string;
  /** Optional leading element rendered before filter buttons (e.g. a date range picker) */
  leading?: React.ReactNode;
}

export function FilterBar({
  dimensions,
  filters,
  onFiltersChange,
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search...",
  leading,
}: FilterBarProps) {
  const handleToggle = useCallback(
    (dimensionKey: string, value: string) => {
      const current = filters[dimensionKey] ?? new Set<string>();
      const next = new Set(current);
      if (next.has(value)) {
        next.delete(value);
      } else {
        next.add(value);
      }
      onFiltersChange({ ...filters, [dimensionKey]: next });
    },
    [filters, onFiltersChange],
  );

  const handleClearDimension = useCallback(
    (dimensionKey: string) => {
      onFiltersChange({ ...filters, [dimensionKey]: new Set<string>() });
    },
    [filters, onFiltersChange],
  );

  const handleRemoveChip = useCallback(
    (dimensionKey: string, value: string) => {
      const current = filters[dimensionKey] ?? new Set<string>();
      const next = new Set(current);
      next.delete(value);
      onFiltersChange({ ...filters, [dimensionKey]: next });
    },
    [filters, onFiltersChange],
  );

  const handleClearAll = useCallback(() => {
    const cleared: FilterState = {};
    for (const dim of dimensions) {
      cleared[dim.key] = new Set<string>();
    }
    onFiltersChange(cleared);
  }, [dimensions, onFiltersChange]);

  const hasActiveFilters = dimensions.some(
    (d) => (filters[d.key]?.size ?? 0) > 0,
  );

  return (
    <div className="space-y-2">
      {/* Filter triggers + search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {leading}
          {leading && <div className="mx-0.5 h-4 w-px bg-border" />}
          {dimensions.map((dim) => (
            <FacetedFilter
              key={dim.key}
              dimension={dim}
              selected={filters[dim.key] ?? new Set<string>()}
              onToggle={(value) => handleToggle(dim.key, value)}
              onClear={() => handleClearDimension(dim.key)}
            />
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Active filter chips */}
      {hasActiveFilters && (
        <FilterChips
          dimensions={dimensions}
          filters={filters}
          onRemove={handleRemoveChip}
          onClearAll={handleClearAll}
        />
      )}
    </div>
  );
}

/* ── Helper: check if any value in a set matches the filter ── */

/**
 * Returns true if the filter set is empty (no filter applied)
 * or the value is in the set.
 */
export function matchesFilter(
  filterSet: Set<string> | undefined,
  value: string,
): boolean {
  if (!filterSet || filterSet.size === 0) return true;
  return filterSet.has(value);
}
