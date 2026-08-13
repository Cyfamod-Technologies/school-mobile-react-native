/** Minimal shape of a child shown in a parent's child switcher. */
export interface StudentSummary {
  admissionNumber: string;
  /**
   * Display-only, built with `formatFullName` — this type is never edited or
   * posted, so unlike `StudentProfile` it can carry a joined name safely.
   */
  fullName: string;
  class: string;
  classArm: string;
  profileImageUrl?: string;
}

export interface StudentProfile {
  admissionNumber: string;
  // The student's own name is three columns on the backend, same as the
  // guardian's below, and the profile deliberately carries no joined
  // "full name" alongside them — a joined string invites being edited and
  // re-split, which can't be done without guessing ("Peace added cycy"
  // edited down to "Unaware" can't tell you whether the middle and last
  // names were dropped or merely left out). Where a single display string
  // is genuinely needed, build it with `formatFullName` at the point of use.
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  // Guardian names are stored as separate columns on the backend's parent
  // record, so they're kept separate here too rather than joined into one
  // display string and re-split on save.
  guardianFirstName: string;
  guardianMiddleName: string;
  guardianLastName: string;
  guardianPhone: string;
  profileImageUrl?: string;
  session: string;
  term: string;
  class: string;
  classArm: string;
  /** Bio-data required before a student can view/download their results. */
  dateOfBirth: string;
  gender: string;
  nationality: string;
  stateOfOrigin: string;
  lgaOfOrigin: string;
  bloodGroupId: string;
  /** The school the student belongs to — shown as a branding indicator. */
  schoolName: string;
  schoolLogoUrl?: string;
}

/** Bio-data fields that must be filled before a student can view results. */
const REQUIRED_BIO_DATA_FIELDS = [
  "dateOfBirth",
  "gender",
  "nationality",
  "stateOfOrigin",
  "lgaOfOrigin",
  "bloodGroupId",
] as const satisfies readonly (keyof StudentProfile)[];

export function isBioDataComplete(profile: StudentProfile): boolean {
  return REQUIRED_BIO_DATA_FIELDS.every(
    (field) => profile[field].trim().length > 0,
  );
}

export interface StudentResultDownload {
  fileName: string;
  localUri?: string;
}

export interface StudentSession {
  id: string;
  name: string;
  /**
   * `startDate`/`endDate` bound the attendance calendar to the months a term
   * actually covers. Optional because an older API build returns terms
   * without them — callers must cope with their absence rather than assume a
   * range.
   */
  terms: {
    id: string;
    name: string;
    startDate?: string;
    endDate?: string;
    /**
     * `"manual"` means the school records a term-level attendance summary
     * elsewhere rather than a daily register — the calendar has nothing to
     * show and shouldn't try. Optional for the same reason as the dates:
     * absent on an older API build, in which case treat it as `"daily"`, the
     * feature's original behaviour.
     */
    attendanceEntryMode?: "daily" | "manual";
  }[];
}

/**
 * `GET /student/sessions` bundles a school-wide setting into its `meta` —
 * whether a result PIN is required to download the result PDF (schools can
 * turn this off from the admin/staff app's result settings).
 */
export interface StudentSessionsResult {
  sessions: StudentSession[];
  requirePinForPdfDownload: boolean;
}

export interface StudentParent {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  phone: string;
  email?: string;
}

export interface UpdateStudentProfileParams {
  current: StudentProfile;
  changes: Partial<StudentProfile>;
}

export interface StudentCountry {
  id: string;
  name: string;
  code: string;
}

export interface StudentState {
  id: string;
  countryId: string;
  name: string;
  code: string;
}

export interface StudentLga {
  id: string;
  stateId: string;
  name: string;
}

export interface StudentBloodGroup {
  id: string;
  name: string;
}

/** Shape returned by GET /student/dashboard — adjust to match your backend. */
export interface StudentDashboard {
  profile: StudentProfile;
  subjects: string[];
  /**
   * Ids for the session and term `profile` names. They live here rather than
   * on `profile` because `profile` doubles as the edit form's value shape —
   * anything added there gets posted back on save, and these are read-only
   * context. Empty when the school has set no current period.
   */
  currentSessionId: string;
  currentTermId: string;
}
