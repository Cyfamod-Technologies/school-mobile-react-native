import type { StudentSummary } from "~/features/student/types";

export interface Token {
  access: string;
  /** System role from the login response (e.g. "admin", "teacher") — present
   * for staff-app logins, used to avoid probing role-gated endpoints. */
  role?: string;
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

export type AccountType = "staff" | "student";

export interface FindAccountDTO {
  accountType: AccountType;
  identifier: string;
}

export interface FindAccountResponse {
  found: boolean;
}

/** Staff-app account roles — determined from the signed-in user's details,
 * not from a login screen switch. */
export type StaffAccountRole = "staff" | "admin";

/** Normalized identity returned by the audience-specific profile endpoints. */
export interface User {
  id?: string;
  name?: string;
  email: string;
  full_name?: string;
  /** Staff-app role; absent for student/parent accounts. */
  role?: StaffAccountRole | string;
  /** Staff-app permissions; absent for student/parent accounts. */
  permissions?: string[];
  /** Present when the caller is a parent; one entry per child. */
  children?: StudentSummary[];
  /** Count returned by the shared user profile until child records are exposed. */
  linkedStudentsCount?: number;
}
