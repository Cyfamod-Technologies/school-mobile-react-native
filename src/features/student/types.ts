/** Minimal shape of a child shown in a parent's child switcher. */
export interface StudentSummary {
  admissionNumber: string;
  fullName: string;
  class: string;
  classArm: string;
  profileImageUrl?: string;
}

export interface StudentProfile {
  admissionNumber: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  profileImageUrl?: string;
  session: string;
  term: string;
  class: string;
  classArm: string;
}

export interface StudentResultDownload {
  fileName: string;
  sessionId: string;
  termId: string;
  localUri?: string;
  results?: StudentSubjectResult[];
}

export interface StudentResultComponent {
  id: string;
  label: string;
  score: number | string | null;
}

export interface StudentSubjectResult {
  subject: string;
  components: StudentResultComponent[];
  total: number | string | null;
}

export interface StudentSession {
  id: string;
  name: string;
  terms: { id: string; name: string }[];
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
}
