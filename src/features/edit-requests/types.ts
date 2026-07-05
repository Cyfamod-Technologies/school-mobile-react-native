import type { StudentProfileFormValues } from "~/features/student/schemas";
import type { UserRole } from "~/hooks/use-auth-store";

export type EditRequestStatus = "pending" | "approved" | "rejected";

/** A student or parent's proposed change to a profile, pending admin sign-off. */
export interface EditRequest {
  id: string;
  targetAdmissionNumber: string;
  requestedBy: UserRole;
  changes: Partial<StudentProfileFormValues>;
  status: EditRequestStatus;
  submittedAt: string;
}

export interface SubmitEditRequestPayload {
  targetAdmissionNumber: string;
  requestedBy: UserRole;
  changes: Partial<StudentProfileFormValues>;
}
