export type StudentStatus = "Active" | "Inactive";

export interface StaffStudentSummary {
  admissionNumber: string;
  fullName: string;
  class: string;
  classArm: string;
  parentName: string | null;
  session: string;
  status: StudentStatus;
}

export interface StaffStudentDetail extends StaffStudentSummary {
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
}

export interface StaffStudentFilters {
  search?: string;
  session?: string;
  class?: string;
  classArm?: string;
}
