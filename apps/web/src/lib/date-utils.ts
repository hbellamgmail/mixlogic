/**
 * Pure date utilities for the schedule feature.
 * All dates are ISO strings (YYYY-MM-DD). No timezone concerns here —
 * these operate on calendar dates, not timestamps.
 */

/** Get Mon–Sun ISO dates for the week containing the given date. */
export function getWeekDates(isoDate: string): string[] {
  const d = new Date(isoDate + "T12:00:00"); // noon to avoid DST issues
  const dow = d.getDay(); // 0=Sun
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(d);
  monday.setDate(d.getDate() + mondayOffset);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    dates.push(formatIsoDate(day));
  }
  return dates;
}

/** Format an ISO date into day and date labels. */
export function formatDateLabel(isoDate: string): { dayLabel: string; dateLabel: string } {
  const d = new Date(isoDate + "T12:00:00");
  const dayLabel = d.toLocaleDateString("en-US", { weekday: "short" });
  const dateLabel = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return { dayLabel, dateLabel };
}

/** Format a week title like "Week of Mar 16 – Mar 22". */
export function formatWeekTitle(startDate: string, endDate: string): string {
  const s = new Date(startDate + "T12:00:00");
  const e = new Date(endDate + "T12:00:00");
  const startLabel = s.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endLabel = e.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `Week of ${startLabel} \u2013 ${endLabel}`;
}

/** Today's ISO date string. */
export function getToday(): string {
  return formatIsoDate(new Date());
}

/** Tomorrow's ISO date string. */
export function getTomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatIsoDate(d);
}

/** Add N days to an ISO date string. */
export function addDays(isoDate: string, n: number): string {
  const d = new Date(isoDate + "T12:00:00");
  d.setDate(d.getDate() + n);
  return formatIsoDate(d);
}

/** Convert 24h time "05:00" to 12h "5:00 AM". */
export function formatTime24to12(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  let h = parseInt(hStr, 10);
  const suffix = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${mStr} ${suffix}`;
}

/** Convert 12h time "5:00 AM" to 24h "05:00". */
export function formatTime12to24(time12: string): string {
  const match = time12.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return time12;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const period = match[3].toUpperCase();
  if (period === "AM" && h === 12) h = 0;
  else if (period === "PM" && h !== 12) h += 12;
  return `${String(h).padStart(2, "0")}:${m}`;
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
