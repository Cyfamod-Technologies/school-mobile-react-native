import { format, formatDistanceToNow, isPast } from "date-fns";
import type {
  AssignmentStatus,
  StudentAssignment,
  StudentAssignmentStatus,
  TeacherAssignment,
} from "~/features/assignments/types";

export function getAssignmentStatus(
  assignment: Pick<TeacherAssignment, "dueAt">,
): AssignmentStatus {
  return isPast(new Date(assignment.dueAt)) ? "past" : "active";
}

export function formatAssignmentDueDate(dueAt: string): string {
  return format(new Date(dueAt), "EEE, d MMM · h:mm a");
}

export function formatAssignmentDueDistance(dueAt: string): string {
  const date = new Date(dueAt);
  const distance = formatDistanceToNow(date, { addSuffix: true });
  return isPast(date) ? `Closed ${distance}` : `Due ${distance}`;
}

export function getStudentAssignmentStatus(
  assignment: Pick<StudentAssignment, "dueAt" | "submission">,
): StudentAssignmentStatus {
  if (assignment.submission) return "submitted";
  return isPast(new Date(assignment.dueAt)) ? "overdue" : "pending";
}

export function formatAssignmentDate(value: string): string {
  return format(new Date(value), "d MMM yyyy");
}

export function formatSubmissionDate(value: string): string {
  return format(new Date(value), "d MMM yyyy · h:mm a");
}

export function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  }

  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}
