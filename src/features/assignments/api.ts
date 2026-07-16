import { demoDelay } from "~/lib/config/demo";
import {
  DEMO_ASSIGNMENT_CONTEXTS,
  DEMO_ASSIGNMENT_SUBMISSIONS,
  DEMO_TEACHER_ASSIGNMENTS,
} from "~/features/assignments/demo-data";
import { getAssignmentStatus } from "~/features/assignments/utils";
import type {
  AssignmentFormValues,
  AssignmentSubmission,
  TeacherAssignment,
  TeacherAssignmentContext,
  TeacherAssignmentListParams,
} from "~/features/assignments/types";

let assignmentStore = [...DEMO_TEACHER_ASSIGNMENTS];

function resolveContext(contextId: string): TeacherAssignmentContext {
  const context = DEMO_ASSIGNMENT_CONTEXTS.find(
    (item) => item.id === contextId,
  );
  if (!context) throw new Error("The selected class is no longer available.");
  return context;
}

function buildAssignment(
  values: AssignmentFormValues,
  existing?: TeacherAssignment,
): TeacherAssignment {
  const context = resolveContext(values.contextId);
  const subject = context.subjects.find((item) => item.id === values.subjectId);
  if (!subject) throw new Error("Select a subject assigned to this class.");

  const { subjects: _subjects, ...contextSnapshot } = context;
  const now = new Date().toISOString();

  return {
    id: existing?.id ?? `assignment-${Date.now()}`,
    title: values.title.trim(),
    description: values.description.trim() || undefined,
    subject,
    context: contextSnapshot,
    contentType: values.contentType,
    contentText:
      values.contentType === "typed" ? values.contentText.trim() : undefined,
    attachments: values.contentType === "files" ? values.attachments : [],
    dueAt: new Date(values.dueAt.replace(" ", "T")).toISOString(),
    totalMarks: values.totalMarks ? Number(values.totalMarks) : undefined,
    submissionType: values.submissionType,
    allowMultipleFiles: values.allowMultipleFiles,
    allowLateSubmission: values.allowLateSubmission,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    statistics: existing?.statistics ?? {
      totalStudents: context.studentCount,
      submitted: 0,
      pending: context.studentCount,
      overdue: 0,
    },
  };
}

const AssignmentService = {
  getTeacherOptions: async (): Promise<TeacherAssignmentContext[]> => {
    await demoDelay(250);
    return DEMO_ASSIGNMENT_CONTEXTS;
  },

  getTeacherAssignments: async ({
    filter,
  }: TeacherAssignmentListParams): Promise<TeacherAssignment[]> => {
    await demoDelay(350);
    return assignmentStore
      .filter(
        (assignment) =>
          filter === "all" || getAssignmentStatus(assignment) === filter,
      )
      .sort(
        (left, right) =>
          new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime(),
      );
  },

  getTeacherAssignment: async (id: string): Promise<TeacherAssignment> => {
    await demoDelay(250);
    const assignment = assignmentStore.find((item) => item.id === id);
    if (!assignment) throw new Error("Assignment not found.");
    return assignment;
  },

  createTeacherAssignment: async (
    values: AssignmentFormValues,
  ): Promise<TeacherAssignment> => {
    await demoDelay(500);
    const assignment = buildAssignment(values);
    assignmentStore = [assignment, ...assignmentStore];
    return assignment;
  },

  updateTeacherAssignment: async ({
    id,
    values,
  }: {
    id: string;
    values: AssignmentFormValues;
  }): Promise<TeacherAssignment> => {
    await demoDelay(500);
    const current = assignmentStore.find((item) => item.id === id);
    if (!current) throw new Error("Assignment not found.");
    const updated = buildAssignment(values, current);
    assignmentStore = assignmentStore.map((item) =>
      item.id === id ? updated : item,
    );
    return updated;
  },

  deleteTeacherAssignment: async (id: string): Promise<void> => {
    await demoDelay(400);
    if (!assignmentStore.some((item) => item.id === id)) {
      throw new Error("Assignment not found.");
    }
    assignmentStore = assignmentStore.filter((item) => item.id !== id);
  },

  getAssignmentSubmissions: async (
    assignmentId: string,
  ): Promise<AssignmentSubmission[]> => {
    await demoDelay(350);
    const assignment = assignmentStore.find((item) => item.id === assignmentId);
    if (!assignment) throw new Error("Assignment not found.");

    return DEMO_ASSIGNMENT_SUBMISSIONS.map((submission, index) => ({
      ...submission,
      id: `${assignmentId}-${submission.id}`,
      assignmentId,
      status:
        index < Math.min(assignment.statistics.submitted, 3)
          ? "submitted"
          : "pending",
      submittedAt:
        index < Math.min(assignment.statistics.submitted, 3)
          ? submission.submittedAt
          : undefined,
      attachments:
        index < Math.min(assignment.statistics.submitted, 3)
          ? submission.attachments
          : [],
    }));
  },

  getAssignmentSubmission: async (
    assignmentId: string,
    submissionId: string,
  ): Promise<AssignmentSubmission> => {
    const submissions =
      await AssignmentService.getAssignmentSubmissions(assignmentId);
    const submission = submissions.find((item) => item.id === submissionId);
    if (!submission || submission.status !== "submitted") {
      throw new Error("Submission not found.");
    }
    return submission;
  },
};

export default AssignmentService;
