export interface StudentProfile {
  admissionNumber: string;
  fullName: string;
  session: string;
  term: string;
  class: string;
  classArm: string;
}

/** Shape returned by GET /student/dashboard — adjust to match your backend. */
export interface StudentDashboard {
  profile: StudentProfile;
  subjects: string[];
}
