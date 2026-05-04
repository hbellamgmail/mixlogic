import crypto from "node:crypto";

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/**
 * Generate a human-readable sequential number like ORD-20260315-A3F2
 * Format: {PREFIX}-{YYYYMMDD}-{4 hex chars}
 */
export function generateNumber(prefix: string): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${date}-${suffix}`;
}

/**
 * Derive a short customer code from the customer name.
 * Takes first 3 alpha chars of the first two words (or up to 6 from a single word).
 * Examples:
 *   "River Front Construction" → "RIVFRO"
 *   "ABC Inc." → "ABCINC"
 *   "Acme" → "ACME"
 *   "Joe's Concrete" → "JOECON"
 */
export function generateCustomerCode(name: string): string {
  const words = name
    .toUpperCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Z]/g, ""))
    .filter((w) => w.length > 0);

  if (words.length === 0) return "CUST";

  if (words.length === 1) {
    return words[0].slice(0, 6) || "CUST";
  }

  // Take first 3 chars of word 1 + first 3 chars of word 2
  return (words[0].slice(0, 3) + words[1].slice(0, 3)) || "CUST";
}

/**
 * Generate a sequential project code like PRJ-00001.
 * @param sequenceNumber — the next sequence number (1-based)
 */
export function generateProjectCode(sequenceNumber: number): string {
  return `PRJ-${String(sequenceNumber).padStart(5, "0")}`;
}
