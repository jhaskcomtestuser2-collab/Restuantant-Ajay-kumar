// Shared date-range helpers for the admin panel and the reports API.
// The restaurant runs on India Standard Time (UTC+05:30), but servers (and the
// MongoDB timestamps) use UTC. Every "day" boundary is therefore computed in IST,
// so an order placed at 00:30 IST belongs to the new day, not the previous one.

export const RESTAURANT_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "week"
  | "30days"
  | "month"
  | "last_month"
  | "all"
  | "custom";

export const DATE_RANGE_PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "week", label: "Last 7 days" },
  { value: "30days", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom" },
];

export function isDateRangePreset(value: unknown): value is DateRangePreset {
  return typeof value === "string" && DATE_RANGE_PRESETS.some((preset) => preset.value === value);
}

/** YYYY-MM-DD of the IST calendar day that contains `value`. */
export function istDateKey(value: string | number | Date): string {
  const time = new Date(value).getTime();
  return new Date(time + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Hour of day (0-23) in IST. */
export function istHour(value: string | number | Date): number {
  const time = new Date(value).getTime();
  return new Date(time + IST_OFFSET_MS).getUTCHours();
}

/** The UTC instant at which the given IST calendar day starts. */
export function istDayStart(key: string): Date {
  return new Date(Date.parse(`${key}T00:00:00.000Z`) - IST_OFFSET_MS);
}

export function addDaysToKey(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export type ResolvedDateRange = {
  preset: DateRangePreset;
  /** Inclusive first IST day, or null for "all time". */
  startKey: string | null;
  /** Inclusive last IST day, or null for "all time". */
  endKey: string | null;
  /** UTC instant (inclusive) */
  start: Date | null;
  /** UTC instant (exclusive) */
  end: Date | null;
  label: string;
  days: number | null;
};

function formatKey(key: string) {
  return new Date(`${key}T00:00:00.000Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function describeRange(startKey: string | null, endKey: string | null) {
  if (!startKey || !endKey) return "All time";
  if (startKey === endKey) return formatKey(startKey);
  return `${formatKey(startKey)} – ${formatKey(endKey)}`;
}

export function resolveDateRange(
  preset: DateRangePreset,
  custom?: { startDate?: string | null; endDate?: string | null },
  now: Date = new Date(),
): ResolvedDateRange {
  const today = istDateKey(now);
  let startKey: string | null = null;
  let endKey: string | null = null;

  switch (preset) {
    case "today":
      startKey = endKey = today;
      break;
    case "yesterday":
      startKey = endKey = addDaysToKey(today, -1);
      break;
    case "week":
      startKey = addDaysToKey(today, -6);
      endKey = today;
      break;
    case "30days":
      startKey = addDaysToKey(today, -29);
      endKey = today;
      break;
    case "month":
      startKey = `${today.slice(0, 7)}-01`;
      endKey = today;
      break;
    case "last_month": {
      const firstOfThisMonth = `${today.slice(0, 7)}-01`;
      const lastOfPrevMonth = addDaysToKey(firstOfThisMonth, -1);
      startKey = `${lastOfPrevMonth.slice(0, 7)}-01`;
      endKey = lastOfPrevMonth;
      break;
    }
    case "custom": {
      if (!isValidDateKey(custom?.startDate)) throw new Error("Start date must use YYYY-MM-DD format.");
      if (!isValidDateKey(custom?.endDate)) throw new Error("End date must use YYYY-MM-DD format.");
      startKey = custom.startDate;
      endKey = custom.endDate;
      if (startKey > endKey) throw new Error("Start date cannot be after end date.");
      break;
    }
    case "all":
    default:
      break;
  }

  if (!startKey || !endKey) {
    return { preset, startKey: null, endKey: null, start: null, end: null, label: "All time", days: null };
  }
  const start = istDayStart(startKey);
  const end = istDayStart(addDaysToKey(endKey, 1));
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  return { preset, startKey, endKey, start, end, label: describeRange(startKey, endKey), days };
}

/** The window of equal length immediately before `range` (null for all-time). */
export function previousRange(range: ResolvedDateRange): ResolvedDateRange | null {
  if (!range.startKey || !range.endKey || !range.days) return null;
  let startKey: string;
  let endKey: string;
  if (range.preset === "month" || range.preset === "last_month") {
    // Compare a month with the previous month (same number of elapsed days).
    const prevMonthEnd = addDaysToKey(range.startKey, -1);
    startKey = `${prevMonthEnd.slice(0, 7)}-01`;
    const candidate = addDaysToKey(startKey, range.days - 1);
    endKey = candidate > prevMonthEnd ? prevMonthEnd : candidate;
  } else {
    endKey = addDaysToKey(range.startKey, -1);
    startKey = addDaysToKey(endKey, -(range.days - 1));
  }
  return resolveDateRange("custom", { startDate: startKey, endDate: endKey });
}

/** Does an ISO timestamp fall inside the range? */
export function isInRange(value: string | undefined | null, range: Pick<ResolvedDateRange, "start" | "end">) {
  if (!range.start || !range.end) return true;
  if (!value) return false;
  const time = new Date(value).getTime();
  return time >= range.start.getTime() && time < range.end.getTime();
}

export function formatIstTime(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: RESTAURANT_TIME_ZONE });
}

export function formatIstDateTime(value: string) {
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: RESTAURANT_TIME_ZONE });
}

/**
 * Reads `range`, `start_date`, `end_date` from a query string.
 * Returns null when no range was requested (caller keeps its default behaviour).
 */
export function rangeFromSearchParams(params: URLSearchParams, fallback: DateRangePreset | null = null): ResolvedDateRange | null {
  const raw = params.get("range");
  const preset = isDateRangePreset(raw) ? raw : fallback;
  if (!preset) return null;
  return resolveDateRange(preset, { startDate: params.get("start_date"), endDate: params.get("end_date") });
}
