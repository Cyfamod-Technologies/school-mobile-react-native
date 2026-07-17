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

export interface StudentAttendanceSummary {
  percentage: number;
  presentCount: number;
  absentCount: number;
  lastMarkedAt?: string;
}

export interface StudentNote {
  label: string;
  value: string;
  visibility: "staff" | "admin";
}

export interface StaffStudentDetail extends StaffStudentSummary {
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  parentPhone?: string;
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
  attendanceSummary?: StudentAttendanceSummary;
  notes?: StudentNote[];
}

export interface StaffStudentFilters {
  search?: string;
  sessionId?: string;
  classId?: string;
  classArmId?: string;
}
