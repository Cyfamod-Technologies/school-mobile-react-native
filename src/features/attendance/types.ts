/**
 * The four statuses the backend accepts (`StudentAttendanceController::STATUSES`).
 * Staff can only *set* present/absent from mobile — see `MarkableStatus` — but
 * a record made elsewhere may hold any of them, so reads keep the full set.
 */
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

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
  summary: StudentAttendanceSummary;
  days: StudentAttendanceDay[];
}

export interface StudentAttendanceFilters {
  sessionId: string;
  termId: string;
  /** "YYYY-MM". */
  month: string;
}
