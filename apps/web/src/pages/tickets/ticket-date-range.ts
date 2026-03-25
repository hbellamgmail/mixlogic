import type { DatePreset } from "@/components/date-range-filter";
import { dateOnlyToUtcDate, localDateStr, offsetDateStr } from "@/lib/format";

export type TicketDateRangePreset =
  | "yesterday"
  | "today"
  | "tomorrow"
  | "this_week"
  | "last_7_days"
  | "last_30_days";

export interface TicketDateRangeValue {
  startDate: string;
  endDate: string;
}

export const TICKET_DATE_PRESETS: DatePreset[] = [
  { value: "yesterday", label: "Yesterday" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "this_week", label: "This Week" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "last_30_days", label: "Last 30 Days" },
];

export function getTicketPresetRange(
  preset: TicketDateRangePreset,
  timezone?: string | null,
): TicketDateRangeValue {
  switch (preset) {
    case "yesterday":
      return { startDate: offsetDateStr(-1, timezone), endDate: offsetDateStr(-1, timezone) };
    case "today":
      return { startDate: localDateStr(timezone), endDate: localDateStr(timezone) };
    case "tomorrow":
      return { startDate: offsetDateStr(1, timezone), endDate: offsetDateStr(1, timezone) };
    case "this_week": {
      const todayParts = localDateStr(timezone).split("-").map(Number);
      const today = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]);
      const day = today.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      const monday = new Date(today);
      monday.setDate(today.getDate() + mondayOffset);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return {
        startDate: formatCalendarDate(monday),
        endDate: formatCalendarDate(sunday),
      };
    }
    case "last_7_days":
      return { startDate: offsetDateStr(-6, timezone), endDate: localDateStr(timezone) };
    case "last_30_days":
      return { startDate: offsetDateStr(-29, timezone), endDate: localDateStr(timezone) };
  }
}

export function getDateRangeSpanDays(startDate: string, endDate: string): number {
  return Math.round(
    (dateOnlyToUtcDate(endDate).getTime() - dateOnlyToUtcDate(startDate).getTime()) / 86_400_000,
  ) + 1;
}

export function validateTicketDateRange(
  startDate: string,
  endDate: string,
  maxDays = 31,
): string | null {
  if (startDate > endDate) {
    return "Start date must be on or before end date.";
  }

  const spanDays = getDateRangeSpanDays(startDate, endDate);
  if (spanDays > maxDays) {
    return `Ticket ranges cannot exceed ${maxDays} days.`;
  }

  return null;
}

function formatCalendarDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
