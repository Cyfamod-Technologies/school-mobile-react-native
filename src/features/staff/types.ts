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
  className: string;
  arm: string;
  session: string;
  subjects: string[];
  classId: string;
  classArmId: string;
  classSection?: string;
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
