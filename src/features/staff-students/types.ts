export type StudentStatus = "Active" | "Inactive";

export interface StaffStudentSummary {
  id: string;
  admissionNumber: string;
  fullName: string;
  class: string;
  classArm: string;
  parentName: string | null;
  session: string;
  status: StudentStatus;
}

/**
 * Full payload for the `PUT /students/{id}` update. The endpoint is a full
 * replace, so required fields the sheet doesn't edit (name, session/term/class,
 * status) are preserved from the loaded record. `bloodGroup` is sent as a name
 * (the backend resolves it to `blood_group_id`).
 */
export interface UpdateStaffStudentPayload {
  firstName: string;
  middleName?: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  admissionDate: string;
  currentSessionId: string;
  currentTermId: string;
  schoolClassId: string;
  classArmId?: string;
  status: string;
  nationality: string;
  stateOfOrigin: string;
  lgaOfOrigin: string;
  bloodGroup: string;
  house: string;
  club: string;
  address: string;
  medicalInformation: string;
  parentId?: string;
}

/** Payload for `PUT /parents/{parent}` — updates the linked guardian record. */
export interface UpdateParentPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
}

export interface StudentNote {
  label: string;
  value: string;
  visibility: "staff" | "admin";
}

export interface StudentSkillType {
  id: string;
  name: string;
  skillCategoryId: string;
  category: string;
}

export interface StudentSkillRating {
  id: string;
  skillTypeId: string;
  ratingValue: number;
  sessionId: string;
  termId: string;
}

export interface StudentSkillRatingFilters {
  studentId: string;
  sessionId: string;
  termId: string;
}

export interface SubmitStudentSkillRatingsPayload extends StudentSkillRatingFilters {
  ratings: {
    skillTypeId: string;
    ratingValue: number;
    ratingId?: string;
  }[];
}

export interface TermSummaryFilters {
  studentId: string;
  sessionId: string;
  termId: string;
}

/**
 * `GET /students/{student}/term-summary`. `classTeacherCommentOptions` /
 * `principalCommentOptions` are suggested templates from the grading scale —
 * only meaningful while `comment_mode` is "manual" (see
 * {@link import("~/features/school/types").ResultPageSettings}).
 */
export interface TermSummary {
  classTeacherComment: string;
  principalComment: string;
  classTeacherCommentOptions: string[];
  principalCommentOptions: string[];
  daysPresent?: number;
  daysAbsent?: number;
}

export interface UpdateTermSummaryPayload extends TermSummaryFilters {
  classTeacherComment?: string;
  principalComment?: string;
  daysPresent?: number;
  daysAbsent?: number;
}

export interface StaffStudentDetail extends StaffStudentSummary {
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  parentPhone?: string;
  parentFirstName?: string;
  parentLastName?: string;
  parentEmail?: string;
  term?: string;
  gender?: string;
  dateOfBirth?: string;
  admissionDate?: string;
  nationality?: string;
  stateOfOrigin?: string;
  lgaOfOrigin?: string;
  bloodGroup?: string;
  medicalInformation?: string;
  section?: string;
  house?: string;
  club?: string;
  profileImageUrl?: string;
  subjects?: string[];
  notes?: StudentNote[];
  // Fields the update endpoint requires but the sheet doesn't edit — kept so an
  // update can preserve them (a full PUT). See updateStudent in api.ts.
  firstName?: string;
  /**
   * Carried purely so the full-replace PUT can send it back unchanged.
   * `StudentController@update` types `middle_name` as `nullable` rather than
   * `sometimes`, so leaving it out of the payload risked clearing a student's
   * stored middle name on every biodata save.
   */
  middleName?: string;
  lastName?: string;
  currentSessionId?: string;
  currentTermId?: string;
  schoolClassId?: string;
  classArmId?: string;
  parentId?: string;
  /** Raw backend status enum (active/inactive/graduated/withdrawn). */
  statusRaw?: string;
}

export interface StaffStudentFilters {
  search?: string;
  sessionId?: string;
  classId?: string;
  classArmId?: string;
}
