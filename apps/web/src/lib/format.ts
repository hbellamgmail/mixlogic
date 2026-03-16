/**
 * Shared formatting utilities for the dcop web app.
 * All common formatters live here — never duplicate in individual hooks.
 */

/** Relative time label for "last updated" displays. */
export function formatLastUpdate(updatedAt: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(updatedAt).getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/** Format a numeric amount as currency ($X.XX). */
export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

/** Format price with UOM suffix ($X.XX/uom). */
export function formatPricePerUnit(amount: number, uom: string): string {
  return `$${amount.toFixed(2)}/${uom}`;
}

/** Format an Address object as a single line: "123 Main St, Chicago, IL 60601". */
export function formatAddress(addr: { street: string; city: string; state: string; zip: string } | null): string | null {
  if (!addr) return null;
  return `${addr.street}, ${addr.city}, ${addr.state} ${addr.zip}`;
}

/** Format cubic yards with thousands separator and yd³ suffix. */
export function formatVolume(yd: number): string {
  return `${yd.toLocaleString()} yd\u00B3`;
}

/** Format a percentage value. */
export function formatPercent(pct: number): string {
  return `${pct.toFixed(1)}%`;
}
