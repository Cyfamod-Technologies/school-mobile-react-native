import { format, isValid, parseISO } from "date-fns";
import type { AttendanceStatus } from "./types";

/**
 * Today as "YYYY-MM-DD" in the device's own timezone.
 *
 * `toISOString()` would convert to UTC first, which hands back yesterday's
 * date for anyone west of Greenwich late in the day — and attendance is
 * keyed on the date string, so that would write the register to the wrong
 * day. `date-fns` `format` reads the local calendar fields.
 */
export function todayLocal() {
  return format(new Date(), "yyyy-MM-dd");
}

/** The current month as "YYYY-MM", local time (see {@link todayLocal}). */
export function currentMonth() {
  return format(new Date(), "yyyy-MM");
}

/** Moves a "YYYY-MM" value by `amount` months, wrapping the year. */
export function shiftMonth(month: string, amount: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return format(new Date(year, monthNumber - 1 + amount, 1), "yyyy-MM");
}

/** "March 2026" for a "YYYY-MM" value. */
export function formatMonthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return format(new Date(year, monthNumber - 1, 1), "MMMM yyyy");
}

/** "21 Nov 2023" for a date string, falling back to the raw value. */
export function formatAttendanceDate(date: string) {
  try {
    return format(parseISO(date), "d MMM yyyy");
  } catch {
    return date;
  }
}

/**
 * Calendar cells for a "YYYY-MM", padded with nulls so the first day lands on
 * its real weekday and the grid ends on a full week of seven.
 */
export function buildCalendarCells(month: string): (number | null)[] {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return [];

  const firstWeekday = new Date(year, monthNumber - 1, 1).getDay();
  const daysInMonth = new Date(year, monthNumber, 0).getDate();

  const cells: (number | null)[] = Array.from(
    { length: firstWeekday },
    () => null,
  );
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  return cells;
}

/** "2026-03" + 7 → "2026-03-07". */
export function calendarDateKey(month: string, day: number) {
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** The "YYYY-MM" a "YYYY-MM-DD" date falls in. */
export function monthOf(date?: string | null) {
  return date && date.length >= 7 ? date.slice(0, 7) : "";
}

/**
 * Every month from `start` to `end` inclusive, as "YYYY-MM".
 *
 * Used to offer only the months the selected term actually covers. Returns []
 * for a missing or reversed range rather than looping — the caller falls back
 * to a rolling window. Capped at 24 to bound a nonsense range from the API.
 */
export function monthsInRange(start?: string | null, end?: string | null) {
  const first = monthOf(start);
  const last = monthOf(end);
  if (!first || !last || first > last) return [];

  const months: string[] = [];
  let cursor = first;
  while (cursor <= last && months.length < 24) {
    months.push(cursor);
    cursor = shiftMonth(cursor, 1);
  }
  return months;
}

/** `count` months ending at `endMonth` inclusive, oldest first. */
export function recentMonths(endMonth: string, count = 12) {
  return Array.from({ length: count }, (_, index) =>
    shiftMonth(endMonth, index - (count - 1)),
  );
}

/**
 * Clamps a "YYYY-MM" into a term's month range. Bounds are optional — an
 * absent one doesn't constrain, so an API build that sends no term dates
 * leaves navigation exactly as free as it was before.
 */
export function clampMonth(
  month: string,
  minMonth?: string,
  maxMonth?: string,
) {
  if (minMonth && month < minMonth) return minMonth;
  if (maxMonth && month > maxMonth) return maxMonth;
  return month;
}

/** Whether a "YYYY-MM-DD" falls inside an optional date range. */
export function isDateWithin(date: string, start?: string, end?: string) {
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

/** Clamps a "YYYY-MM-DD" into an optional range, the day-level `clampMonth`. */
export function clampDate(date: string, start?: string, end?: string) {
  if (start && date < start) return start;
  if (end && date > end) return end;
  return date;
}

/** The earlier of two "YYYY-MM-DD" values, ignoring absent ones. */
export function earliestDate(...dates: (string | undefined)[]) {
  const present = dates.filter((date): date is string => !!date);
  return present.length > 0 ? present.sort()[0] : undefined;
}

/** Parses "YYYY-MM-DD" as local midnight, for a picker's min/max bounds. */
export function toLocalDate(date?: string) {
  if (!date) return undefined;
  const parsed = parseISO(date);
  return isValid(parsed) ? parsed : undefined;
}

/**
 * The term bounds a 422 carries back
 * (`{ message, term_start_date, term_end_date }`), so a rejected date or
 * month can correct the picker's own bounds rather than letting the user hit
 * the same wall twice.
 */
export function termBoundsFromError(error: unknown) {
  const data = (
    error as {
      response?: {
        data?: { term_start_date?: unknown; term_end_date?: unknown };
      };
    }
  )?.response?.data;

  const asDate = (value: unknown) =>
    typeof value === "string" && value.length >= 10 ? value : undefined;

  const startDate = asDate(data?.term_start_date);
  const endDate = asDate(data?.term_end_date);

  return startDate || endDate ? { startDate, endDate } : undefined;
}

/**
 * The exact string `ensureTermsUseDailyAttendance` aborts with when a save
 * targets a manual-mode term — checked with `includes` rather than equality
 * so a minor copy tweak on the backend doesn't silently stop matching.
 */
const ATTENDANCE_MODE_LOCKED_PHRASE = "manual summary is selected";

/**
 * Whether a save failed because the term switched to manual mode — either
 * it already was when the register loaded (a stale local read), or an admin
 * flipped it mid-session. Distinct from `termBoundsFromError`: this error
 * carries no term dates, just the message.
 */
export function isAttendanceModeLockedError(error: unknown) {
  const message = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;

  return (
    typeof message === "string" &&
    message.toLowerCase().includes(ATTENDANCE_MODE_LOCKED_PHRASE)
  );
}

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};
