/** Convert empty/whitespace-only strings to null for nullable DB fields. */
export function emptyToNull(v: string | null | undefined): string | null {
  return v && v.trim() ? v.trim() : null;
}

/** Convert NaN (from empty number inputs) to null. */
export function nanToNull(v: number | null | undefined): number | null {
  return v != null && !Number.isNaN(v) ? v : null;
}
