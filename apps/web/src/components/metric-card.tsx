import { cn } from "@/lib/utils";

export interface MetricCardItem {
  label: string;
  value: string | number;
  detail?: string;
}

interface MetricCardProps {
  item: MetricCardItem;
  className?: string;
}

/** Single summary metric card used across config pages (fleet, plants, workforce). */
export function MetricCard({ item, className }: MetricCardProps) {
  return (
    <div className={cn("rounded-lg border bg-card p-2 sm:px-4 sm:py-3", className)}>
      <p className="truncate text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
        {item.label}
      </p>
      <p className="mt-0.5 text-lg font-semibold leading-tight sm:text-xl">
        {typeof item.value === "number" ? item.value.toLocaleString() : item.value}
      </p>
      <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
        {item.detail ?? "\u00A0"}
      </p>
    </div>
  );
}

interface MetricCardGridProps {
  items: MetricCardItem[];
  className?: string;
}

/**
 * Responsive grid that displays MetricCards.
 *
 * Mobile: 3 columns (compact)
 * lg (≥1024px): adapts to item count (3–6 columns)
 */
export function MetricCardGrid({ items, className }: MetricCardGridProps) {
  const lgCols =
    items.length <= 3
      ? "lg:grid-cols-3"
      : items.length <= 4
        ? "lg:grid-cols-4"
        : items.length <= 5
          ? "lg:grid-cols-5"
          : "lg:grid-cols-6";

  return (
    <div className={cn("grid grid-cols-3 gap-2 sm:gap-3", lgCols, className)}>
      {items.map((item) => (
        <MetricCard key={item.label} item={item} />
      ))}
    </div>
  );
}
