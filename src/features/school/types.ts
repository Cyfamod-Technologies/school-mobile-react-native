/**
 * A named session or term reference returned alongside the school.
 *
 * `startDate`/`endDate` bound the attendance date picker to the current term.
 * Optional: an older API build returns periods without them, and the picker
 * has to fall back to "any past date" rather than refuse every date.
 *
 * `attendanceEntryMode` is a term-only setting (the backend never populates
 * it on a session) — `"manual"` means the class-teacher register is locked
 * for the current term. Always undefined on `currentSession`.
 */
export interface SchoolPeriod {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  attendanceEntryMode?: "daily" | "manual";
}

/**
 * Branding for the school the signed-in user belongs to, plus the school's
 * active session/term. `GET /school` eager-loads `currentSession`/`currentTerm`,
 * which makes this the only term source available to teachers —
 * `/staff/dashboard` returns neither a top-level term nor a term on its
 * assignments. See `~/features/staff/hooks.ts`.
 */
export interface SchoolBranding {
  name: string;
  logoUrl?: string;
  currentSession?: SchoolPeriod;
  currentTerm?: SchoolPeriod;
}

/**
 * `GET/PUT /settings/result-page` display toggles. `commentMode` controls
 * whether term-summary comments (class teacher / principal) are typed
 * manually or auto-derived from the grading scale's score ranges — see
 * {@link import("~/features/staff-students/types").TermSummary}.
 * `requirePinForPdfDownload` gates whether students must enter a result PIN
 * to download their result PDF — see `~/features/student/api.ts`.
 */
export interface ResultPageSettings {
  printTextPercent: number;
  printSpacingPercent: number;
  commentMode: "manual" | "range";
  requirePinForPdfDownload: boolean;
}
