/**
 * The four statuses the backend accepts (`StudentAttendanceController::STATUSES`).
 * Staff can only *set* present/absent from mobile — see `MarkableStatus` — but
 * a record made elsewhere may hold any of them, so reads keep the full set.
 */
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

/**
 * Per-term setting an admin controls (web-only — mobile only reads it).
 * `"daily"` is the ordinary present/absent register this feature builds.
 * `"manual"` means the school enters a term-level summary elsewhere instead
 * — the daily register is locked for that term, on both apps, and the
 * backend 422s a write against it. Always trust this flag over whatever
 * attendance rows do or don't exist for the term.
 */
export type AttendanceEntryMode = "daily" | "manual";

/** What a teacher can set from the mobile register. */
export type MarkableStatus = Extract<AttendanceStatus, "present" | "absent">;

/** Identifies one class/arm/section register for a given day. */
export interface AttendanceContext {
  date: string;
  sessionId: string;
  termId: string;
  classId: string;
  /** Omitted when the assignment covers the whole class. */
  classArmId?: string;
  classSectionId?: string;
}

export interface AttendanceRosterStudent {
  id: string;
  fullName: string;
  admissionNumber: string;
  /** The status already recorded for this date, if any. */
  savedStatus?: AttendanceStatus;
}

export interface SaveAttendanceParams extends AttendanceContext {
  studentId: string;
  status: MarkableStatus;
}

/** One day's record in the student-facing calendar. */
export interface StudentAttendanceDay {
  id: string;
  /** "YYYY-MM-DD". */
  date: string;
  status: AttendanceStatus;
}

/**
 * Term totals. `percentage` is computed server-side and counts *late* as
 * attended — don't re-derive it from present/recordedDays here or the two
 * numbers will disagree.
 */
export interface StudentAttendanceSummary {
  present: number;
  absent: number;
  late: number;
  excused: number;
  recordedDays: number;
  percentage: number;
}

/**
 * `summary` covers the whole selected term; `days` covers only the selected
 * month. They come from one request but answer different questions — the
 * calendar must not be used to recompute the summary.
 *
 * In manual mode `summaryScope` reads `"term"` (the backend fills `summary`
 * from an admin-entered term total, not attendance rows) and `days` is
 * always `[]` — there is nothing to plot on a calendar, by design, not
 * because nothing happened to load.
 */
export interface StudentAttendanceHistory {
  session: { id: string; name: string };
  /**
   * `startDate`/`endDate` bound the month selector to the months the term
   * actually covers. Optional — the API can return them null, in which case
   * the caller falls back to a rolling window of recent months.
   */
  term: {
    id: string;
    name: string;
    startDate?: string;
    endDate?: string;
  };
  /** "YYYY-MM". */
  month: string;
  attendanceEntryMode: AttendanceEntryMode;
  summaryScope: "term" | "month";
  summary: StudentAttendanceSummary;
  days: StudentAttendanceDay[];
}

/** `GET /attendance/mode` — a fresher read than whatever `GET /school` cached. */
export interface AttendanceModeInfo {
  sessionId: string;
  termId: string;
  attendanceEntryMode: AttendanceEntryMode;
}

export interface StudentAttendanceFilters {
  sessionId: string;
  termId: string;
  /** "YYYY-MM". */
  month: string;
}
