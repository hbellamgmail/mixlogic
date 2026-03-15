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
    <div className={cn("rounded-lg border bg-card p-4", className)}>
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {item.label}
      </p>
      <p className="mt-1 text-2xl font-semibold">
        {typeof item.value === "number" ? item.value.toLocaleString() : item.value}
      </p>
      {item.detail && (
        <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
      )}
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
 * Mobile: 2 columns
 * sm (≥640px): 3 columns
 * lg (≥1024px): adapts to item count (up to 6)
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
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", lgCols, className)}>
      {items.map((item) => (
        <MetricCard key={item.label} item={item} />
      ))}
    </div>
  );
}
