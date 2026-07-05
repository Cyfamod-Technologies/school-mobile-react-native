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
  url: string;
}

/** Shape returned by GET /student/dashboard — adjust to match your backend. */
export interface StudentDashboard {
  profile: StudentProfile;
  subjects: string[];
}
