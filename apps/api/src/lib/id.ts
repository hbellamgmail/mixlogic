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
