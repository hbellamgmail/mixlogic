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
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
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

/** Capitalize first letter and replace underscores with spaces. */
export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

/* ------------------------------------------------------------------ */
/*  Timezone-aware date helpers                                        */
/* ------------------------------------------------------------------ */

/**
 * Return a YYYY-MM-DD string for a given instant in a given IANA timezone.
 * Falls back to the browser's local timezone if none is provided.
 */
export function dateStrInTimezone(date: Date | string, timezone?: string | null): string {
  const target = typeof date === "string" ? new Date(date) : date;
  const opts: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(timezone ? { timeZone: timezone } : {}),
  };
  // Intl formats as MM/DD/YYYY — rearrange to YYYY-MM-DD
  const parts = new Intl.DateTimeFormat("en-US", opts).formatToParts(target);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return `${y}-${m}-${d}`;
}

/**
 * Return a YYYY-MM-DD string for "now" in a given IANA timezone.
 * Falls back to the browser's local timezone if none is provided.
 *
 * Usage: `localDateStr("America/Chicago")` → `"2026-03-16"` even when
 *        the browser is in UTC and the UTC date has already rolled to 3/17.
 */
export function localDateStr(timezone?: string | null): string {
  return dateStrInTimezone(new Date(), timezone);
}

/**
 * Return a YYYY-MM-DD string offset by `days` from today in the given timezone.
 */
export function offsetDateStr(days: number, timezone?: string | null): string {
  // Get "today" in the target timezone, then offset in local calendar space
  const todayParts = localDateStr(timezone).split("-").map(Number);
  const d = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Convert a date-only value from the API into a stable YYYY-MM-DD string.
 * Uses UTC components to avoid browser-local date shifting.
 */
export function dateOnlyStr(date: Date | string): string {
  if (typeof date === "string") {
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date(date).toISOString().slice(0, 10);
  }
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Format a date-only value without introducing timezone drift.
 */
export function formatDateOnly(date: Date | string): string {
  const ymd = dateOnlyStr(date);
  const stableLocalNoon = new Date(`${ymd}T12:00:00`);
  return stableLocalNoon.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Convert a YYYY-MM-DD value into a UTC Date for API submission.
 */
export function dateOnlyToUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/* ------------------------------------------------------------------ */
/*  Timezone-aware timestamp helpers                                   */
/*                                                                     */
/*  RULE: Backend stores timestamps in UTC (TIMESTAMP WITH TIME ZONE). */
/*  Frontend ALWAYS converts to/from the tenant (or plant) timezone    */
/*  for display and input.  Never rely on browser-local timezone.      */
/* ------------------------------------------------------------------ */

/**
 * Display a UTC Date as a short time string (e.g. "2:30 PM") in the
 * given IANA timezone.  Falls back to browser timezone if omitted.
 *
 * Use this everywhere a timestamp is shown as a time-of-day.
 */
export function formatTime(date: Date | string, timezone?: string | null): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

/**
 * Display a UTC Date as a full timestamp (e.g. "3/16 2:30:15 PM") in
 * the given IANA timezone.  Useful for timeline events.
 */
export function formatTimestamp(date: Date | string, timezone?: string | null): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString([], {
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

/**
 * Display a UTC Date as a date-only header (e.g. "Mon, Mar 16") in
 * the given IANA timezone.
 */
export function formatDateHeader(date: Date | string, timezone?: string | null): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

/**
 * Convert a UTC Date to a `datetime-local` input value string
 * (YYYY-MM-DDTHH:mm) in the given IANA timezone.
 *
 * Use this when populating a `<input type="datetime-local">` from a
 * server-stored UTC timestamp.
 */
export function utcToDatetimeLocal(date: Date | string, timezone?: string | null): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const opts: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(timezone ? { timeZone: timezone } : {}),
  };
  const parts = new Intl.DateTimeFormat("en-US", opts).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  // Handle midnight: Intl may return "24" for hour in some locales
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/**
 * Convert a `datetime-local` input value (YYYY-MM-DDTHH:mm) in the
 * given IANA timezone to a UTC Date.
 *
 * Use this when reading a `<input type="datetime-local">` value before
 * sending it to the API.
 *
 * Strategy: Build an absolute moment via Intl to figure out the UTC
 * offset of the target timezone at that specific date/time, then shift
 * the naive local date by that offset.
 */
export function datetimeLocalToUtc(localValue: string, timezone?: string | null): Date {
  if (!timezone) {
    // No timezone → fall back to browser-local interpretation
    return new Date(localValue);
  }
  // Parse the input as naive date components
  const [datePart, timePart] = localValue.split("T");
  const [y, mo, d] = datePart.split("-").map(Number);
  const [h, mi] = timePart.split(":").map(Number);

  // Create a Date in UTC with the same wall-clock numbers
  const naiveUtc = Date.UTC(y, mo - 1, d, h, mi);

  // Find the UTC offset of the target timezone at that approximate moment.
  // We format the naive-UTC instant in the target timezone, parse it back,
  // and compute the delta.
  const probe = new Date(naiveUtc);
  const inTz = new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
    timeZone: timezone,
  }).formatToParts(probe);
  const get = (type: string) => Number(inTz.find((p) => p.type === type)!.value);
  const tzHour = get("hour") === 24 ? 0 : get("hour");
  const tzWall = Date.UTC(get("year"), get("month") - 1, get("day"), tzHour, get("minute"));
  const offsetMs = tzWall - naiveUtc;

  // The actual UTC moment = naive wall-clock minus the timezone offset
  return new Date(naiveUtc - offsetMs);
}
