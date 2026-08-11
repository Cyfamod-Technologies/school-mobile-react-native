import { format, parseISO } from "date-fns";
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

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};
