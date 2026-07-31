/** Branding for the school the signed-in user belongs to. */
export interface SchoolBranding {
  name: string;
  logoUrl?: string;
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
  commentMode: "manual" | "range";
  requirePinForPdfDownload: boolean;
}
