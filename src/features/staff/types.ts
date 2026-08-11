export interface StaffProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  address: string;
  gender?: string;
  qualifications?: string;
  employmentStartDate?: string;
  photoUrl?: string;
  schoolName?: string;
  studentPortalLink?: string;
  schoolLogoUrl?: string;
  schoolSignatureUrl?: string;
  schoolDaysInTerm?: string;
  separateSkillCategoriesByClass?: boolean;
  separateSkillsByClass?: boolean;
}

export type SchoolMediaKind = "logo" | "signature";

export interface UpdateSchoolMediaParams {
  kind: SchoolMediaKind;
  uri: string;
}

export interface StaffClass {
  /**
   * The backend's own key for this class/arm/section/session grouping
   * (`TeacherAssignmentScope::contextKey`). Stable and unique across the
   * teacher's assignments, so it's the right selection key where class+arm
   * alone could collide across sections.
   */
  contextKey: string;
  className: string;
  arm: string;
  session: string;
  /** Empty when the assignment carries no session. */
  sessionId: string;
  /**
   * Every subject name shown against this class/arm. For a class teacher the
   * backend folds in the class's *whole* subject list, not just what this
   * staff member teaches — display only, never a permission check. Use
   * `taughtSubjectIds` for that.
   */
  subjects: string[];
  /**
   * Ids of the subjects this staff member is the *subject teacher* for here,
   * i.e. the entries the backend flagged `is_subject_teacher`. Empty for a
   * class teacher who teaches none of their class's subjects.
   */
  taughtSubjectIds: string[];
  classId: string;
  /** Empty when the assignment covers every arm of the class. */
  classArmId: string;
  classSection?: string;
  classSectionId?: string;
  /** Whether this staff member is the class teacher (not just a subject
   * teacher) for this class/arm — controls access to class-teacher-only
   * features. */
  isClassTeacher: boolean;
}

export interface StaffDashboardAdminStats {
  totalStudents?: number;
  totalStaff?: number;
  totalParents?: number;
}

/** Shape returned by GET /staff/dashboard — adjust to match your backend. */
export interface StaffDashboard {
  currentSessionId: string;
  currentSession: string;
  currentTermId: string;
  currentTerm: string;
  assignedClassesCount: number;
  subjectsCount: number;
  adminStats?: StaffDashboardAdminStats;
  profile: StaffProfile;
  classes: StaffClass[];
}
