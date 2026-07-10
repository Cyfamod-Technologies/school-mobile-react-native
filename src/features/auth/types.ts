import type { StudentSummary } from "~/features/student/types";

export interface Token {
  access: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

/** Students log in with their admission number instead of an email. */
export interface StudentLoginDTO {
  admissionNumber: string;
  password: string;
}

/** Staff-app account roles — determined from the signed-in user's details,
 * not from a login screen switch. */
export type StaffAccountRole = "staff" | "admin";

/** Shape returned by GET /auth/me — adjust to match your backend. */
export interface User {
  email: string;
  full_name?: string;
  /** Staff-app role; absent for student/parent accounts. */
  role?: StaffAccountRole | string;
  /** Staff-app permissions; absent for student/parent accounts. */
  permissions?: string[];
  /** Present when the caller is a parent; one entry per child. */
  children?: StudentSummary[];
}
