export type AssignmentContentType = "typed" | "files";
export type AssignmentSubmissionType = "document" | "image" | "both";
export type TeacherAssignmentListFilter = "active" | "past" | "all";
export type AssignmentStatus = "active" | "past";
export type SubmissionStatus = "submitted" | "pending";
export type StudentAssignmentStatus = "pending" | "submitted" | "overdue";
export type StudentAssignmentListFilter = StudentAssignmentStatus | "all";

export interface AssignmentAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url?: string;
}

export interface TeacherAssignmentSubject {
  id: string;
  name: string;
}

export interface TeacherAssignmentContext {
  id: string;
  label: string;
  className: string;
  classArm?: string;
  classSection?: string;
  session: string;
  term: string;
  studentCount: number;
  subjects: TeacherAssignmentSubject[];
}

export interface AssignmentStatistics {
  totalStudents: number;
  submitted: number;
  pending: number;
  overdue: number;
}

export interface TeacherAssignment {
  id: string;
  title: string;
  description?: string;
  subject: TeacherAssignmentSubject;
  context: Omit<TeacherAssignmentContext, "subjects">;
  contentType: AssignmentContentType;
  contentText?: string;
  attachments: AssignmentAttachment[];
  dueAt: string;
  totalMarks?: number;
  submissionType: AssignmentSubmissionType;
  allowMultipleFiles: boolean;
  allowLateSubmission: boolean;
  createdAt: string;
  updatedAt: string;
  statistics: AssignmentStatistics;
}

export interface AssignmentStudent {
  id: string;
  admissionNumber: string;
  fullName: string;
  profileImageUrl?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  student: AssignmentStudent;
  status: SubmissionStatus;
  submittedAt?: string;
  isLate: boolean;
  attemptNumber: number;
  attachments: AssignmentAttachment[];
}

export interface StudentAssignmentSubmission {
  id: string;
  submittedAt: string;
  isLate: boolean;
  attemptNumber: number;
  attachments: AssignmentAttachment[];
}

export interface StudentAssignment {
  id: string;
  title: string;
  description?: string;
  teacherName: string;
  subject: TeacherAssignmentSubject;
  context: {
    className: string;
    classArm?: string;
    session: string;
    term: string;
  };
  contentType: AssignmentContentType;
  contentText?: string;
  attachments: AssignmentAttachment[];
  assignedAt: string;
  dueAt: string;
  totalMarks?: number;
  submissionType: AssignmentSubmissionType;
  allowMultipleFiles: boolean;
  allowLateSubmission: boolean;
  allowResubmission: boolean;
  submission?: StudentAssignmentSubmission;
}

export interface StudentAssignmentSummary {
  total: number;
  submitted: number;
  pending: number;
  overdue: number;
}

export interface AssignmentFormValues {
  contextId: string;
  subjectId: string;
  title: string;
  description: string;
  contentType: AssignmentContentType;
  contentText: string;
  attachments: AssignmentAttachment[];
  dueAt: string;
  totalMarks: string;
  submissionType: AssignmentSubmissionType;
  allowMultipleFiles: boolean;
  allowLateSubmission: boolean;
}

export interface TeacherAssignmentListParams {
  filter: TeacherAssignmentListFilter;
}

export interface StudentAssignmentListParams {
  admissionNumber?: string;
  filter: StudentAssignmentListFilter;
}

export interface SubmitStudentAssignmentParams {
  admissionNumber?: string;
  assignmentId: string;
  attachments: AssignmentAttachment[];
}
