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
 */
export interface ResultPageSettings {
  commentMode: "manual" | "range";
}
