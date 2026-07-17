import { demoDelay, isDemoModeEnabled } from "~/lib/config/demo";
import {
  DEMO_ASSIGNMENT_CONTEXTS,
  DEMO_ASSIGNMENT_SUBMISSIONS,
  DEMO_STUDENT_ASSIGNMENT_ADMISSION_NUMBER,
  DEMO_STUDENT_ASSIGNMENTS_BY_ADMISSION,
  DEMO_TEACHER_ASSIGNMENTS,
} from "~/features/assignments/demo-data";
import {
  getAssignmentStatus,
  getStudentAssignmentStatus,
} from "~/features/assignments/utils";
import type {
  AssignmentAttachment,
  AssignmentFormValues,
  AssignmentSubmission,
  StudentAssignment,
  StudentAssignmentListParams,
  SubmitStudentAssignmentParams,
  TeacherAssignment,
  TeacherAssignmentContext,
  TeacherAssignmentListParams,
} from "~/features/assignments/types";

let assignmentStore = [...DEMO_TEACHER_ASSIGNMENTS];
let studentAssignmentStore = Object.fromEntries(
  Object.entries(DEMO_STUDENT_ASSIGNMENTS_BY_ADMISSION).map(
    ([admissionNumber, assignments]) => [
      admissionNumber,
      assignments.map((assignment) => ({
        ...assignment,
        attachments: [...assignment.attachments],
        submission: assignment.submission
          ? {
              ...assignment.submission,
              attachments: [...assignment.submission.attachments],
            }
          : undefined,
      })),
    ],
  ),
) as Record<string, StudentAssignment[]>;

function resolveStudentKey(admissionNumber?: string): string {
  return admissionNumber ?? DEMO_STUDENT_ASSIGNMENT_ADMISSION_NUMBER;
}

function assertStudentAssignmentApiAvailable() {
  if (!isDemoModeEnabled) {
    throw new Error(
      "Assignment APIs are not available on the server yet. Enable demo mode to preview this flow.",
    );
  }
}

function supportsAttachment(
  attachment: AssignmentAttachment,
  submissionType: StudentAssignment["submissionType"],
): boolean {
  const isImage = attachment.mimeType.startsWith("image/");
  if (submissionType === "image") return isImage;
  if (submissionType === "document") return !isImage;
  return true;
}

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

  getStudentAssignments: async ({
    admissionNumber,
    filter,
  }: StudentAssignmentListParams): Promise<StudentAssignment[]> => {
    assertStudentAssignmentApiAvailable();
    await demoDelay(350);
    const assignments =
      studentAssignmentStore[resolveStudentKey(admissionNumber)] ?? [];

    return assignments
      .filter(
        (assignment) =>
          filter === "all" || getStudentAssignmentStatus(assignment) === filter,
      )
      .sort(
        (left, right) =>
          new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime(),
      );
  },

  getStudentAssignment: async (
    assignmentId: string,
    admissionNumber?: string,
  ): Promise<StudentAssignment> => {
    assertStudentAssignmentApiAvailable();
    await demoDelay(250);
    const assignment = (
      studentAssignmentStore[resolveStudentKey(admissionNumber)] ?? []
    ).find((item) => item.id === assignmentId);
    if (!assignment) throw new Error("Assignment not found.");
    return assignment;
  },

  submitStudentAssignment: async ({
    admissionNumber,
    assignmentId,
    attachments,
  }: SubmitStudentAssignmentParams): Promise<StudentAssignment> => {
    assertStudentAssignmentApiAvailable();
    await demoDelay(500);
    const key = resolveStudentKey(admissionNumber);
    const assignments = studentAssignmentStore[key] ?? [];
    const current = assignments.find((item) => item.id === assignmentId);

    if (!current) throw new Error("Assignment not found.");
    if (!attachments.length) throw new Error("Select at least one file.");
    if (!current.allowMultipleFiles && attachments.length > 1) {
      throw new Error("This assignment accepts one file only.");
    }
    if (
      attachments.some(
        (attachment) => !supportsAttachment(attachment, current.submissionType),
      )
    ) {
      throw new Error("One or more selected files are not accepted.");
    }

    const isPastDue = new Date(current.dueAt).getTime() < Date.now();
    if (isPastDue && !current.allowLateSubmission) {
      throw new Error("The submission deadline has passed.");
    }
    if (current.submission && (!current.allowResubmission || isPastDue)) {
      throw new Error("This assignment cannot be resubmitted.");
    }

    const updated: StudentAssignment = {
      ...current,
      submission: {
        id:
          current.submission?.id ??
          `student-submission-${assignmentId}-${Date.now()}`,
        submittedAt: new Date().toISOString(),
        isLate: isPastDue,
        attemptNumber: (current.submission?.attemptNumber ?? 0) + 1,
        attachments,
      },
    };

    studentAssignmentStore = {
      ...studentAssignmentStore,
      [key]: assignments.map((assignment) =>
        assignment.id === assignmentId ? updated : assignment,
      ),
    };
    return updated;
  },
};

export default AssignmentService;
