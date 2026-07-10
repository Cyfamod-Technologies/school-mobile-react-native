export interface StaffProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  address: string;
  gender?: string;
  qualifications?: string;
  employmentStartDate?: string;
}

export interface StaffClass {
  className: string;
  arm: string;
  session: string;
  subjects: string[];
}

/** Shape returned by GET /staff/dashboard — adjust to match your backend. */
export interface StaffDashboard {
  currentSession: string;
  currentTerm: string;
  assignedClassesCount: number;
  subjectsCount: number;
  profile: StaffProfile;
  classes: StaffClass[];
}
