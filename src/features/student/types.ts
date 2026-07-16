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
}

export interface StudentSession {
  id: string;
  name: string;
  terms: { id: string; name: string }[];
}

/** Shape returned by GET /student/dashboard — adjust to match your backend. */
export interface StudentDashboard {
  profile: StudentProfile;
  subjects: string[];
}
