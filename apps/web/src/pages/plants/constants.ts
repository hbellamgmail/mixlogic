/** Status → Badge variant mapping shared across plant views. */
export const statusBadgeVariant = {
  online: "success",
  maintenance: "warning",
  offline: "danger",
} as const;

/** Status → marker color mapping shared across plant views. */
export const STATUS_COLORS: Record<string, string> = {
  online: "#22c55e",      // green-500
  offline: "#ef4444",     // red-500
  maintenance: "#f59e0b", // amber-500
};

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
