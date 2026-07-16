import { addDays, addHours, subDays } from "date-fns";
import type {
  AssignmentSubmission,
  TeacherAssignment,
  TeacherAssignmentContext,
} from "~/features/assignments/types";

const now = new Date();

export const DEMO_ASSIGNMENT_CONTEXTS: TeacherAssignmentContext[] = [
  {
    id: "context-ss2a",
    label: "SS 2 · Commercial",
    className: "SS 2",
    classArm: "Commercial",
    session: "2025/2026",
    term: "Third Term",
    studentCount: 28,
    subjects: [
      { id: "subject-mathematics", name: "Mathematics" },
      { id: "subject-economics", name: "Economics" },
    ],
  },
  {
    id: "context-ss1a",
    label: "SS 1 · Main",
    className: "SS 1",
    classArm: "Main",
    session: "2025/2026",
    term: "Third Term",
    studentCount: 24,
    subjects: [
      { id: "subject-mathematics", name: "Mathematics" },
      { id: "subject-physics", name: "Physics" },
    ],
  },
];

const contextSnapshot = (
  context: TeacherAssignmentContext,
): TeacherAssignment["context"] => {
  const { subjects: _subjects, ...snapshot } = context;
  return snapshot;
};

export const DEMO_TEACHER_ASSIGNMENTS: TeacherAssignment[] = [
  {
    id: "assignment-quadratic-equations",
    title: "Quadratic equations practice",
    description: "Complete all questions and show each step of your working.",
    subject: { id: "subject-mathematics", name: "Mathematics" },
    context: contextSnapshot(DEMO_ASSIGNMENT_CONTEXTS[0]),
    contentType: "typed",
    contentText:
      "1. Solve x² + 5x + 6 = 0.\n\n2. Factorise 2x² - 7x + 3.\n\n3. Explain how the discriminant determines the number of roots.",
    attachments: [],
    dueAt: addDays(now, 2).toISOString(),
    totalMarks: 20,
    submissionType: "both",
    allowMultipleFiles: true,
    allowLateSubmission: false,
    createdAt: subDays(now, 2).toISOString(),
    updatedAt: subDays(now, 2).toISOString(),
    statistics: { totalStudents: 28, submitted: 18, pending: 10, overdue: 0 },
  },
  {
    id: "assignment-market-structures",
    title: "Market structures worksheet",
    description: "Use real-world examples where possible.",
    subject: { id: "subject-economics", name: "Economics" },
    context: contextSnapshot(DEMO_ASSIGNMENT_CONTEXTS[0]),
    contentType: "files",
    attachments: [
      {
        id: "file-market-worksheet",
        name: "Market-structures-worksheet.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1_480_000,
      },
    ],
    dueAt: addHours(now, 18).toISOString(),
    totalMarks: 15,
    submissionType: "document",
    allowMultipleFiles: false,
    allowLateSubmission: true,
    createdAt: subDays(now, 4).toISOString(),
    updatedAt: subDays(now, 1).toISOString(),
    statistics: { totalStudents: 28, submitted: 23, pending: 5, overdue: 0 },
  },
  {
    id: "assignment-motion-graphs",
    title: "Motion graphs",
    description: "Draw each graph neatly and label both axes.",
    subject: { id: "subject-physics", name: "Physics" },
    context: contextSnapshot(DEMO_ASSIGNMENT_CONTEXTS[1]),
    contentType: "typed",
    contentText:
      "Sketch displacement-time and velocity-time graphs for an object accelerating uniformly from rest.",
    attachments: [],
    dueAt: subDays(now, 1).toISOString(),
    totalMarks: 10,
    submissionType: "image",
    allowMultipleFiles: true,
    allowLateSubmission: false,
    createdAt: subDays(now, 8).toISOString(),
    updatedAt: subDays(now, 8).toISOString(),
    statistics: { totalStudents: 24, submitted: 20, pending: 0, overdue: 4 },
  },
];

const students = [
  ["student-ada", "CYF/2025/001", "Ada Obi"],
  ["student-daniel", "CYF/2025/002", "Daniel Yusuf"],
  ["student-zainab", "CYF/2025/003", "Zainab Musa"],
  ["student-michael", "CYF/2025/004", "Michael Okafor"],
  ["student-grace", "CYF/2025/005", "Grace Williams"],
] as const;

export const DEMO_ASSIGNMENT_SUBMISSIONS: AssignmentSubmission[] = students.map(
  ([id, admissionNumber, fullName], index) => {
    const submitted = index < 3;
    return {
      id: `submission-${id}`,
      assignmentId: "assignment-quadratic-equations",
      student: { id, admissionNumber, fullName },
      status: submitted ? "submitted" : "pending",
      submittedAt: submitted ? subDays(now, index).toISOString() : undefined,
      isLate: index === 2,
      attemptNumber: index === 1 ? 2 : 1,
      attachments: submitted
        ? [
            {
              id: `submission-file-${id}`,
              name: `${fullName.replace(" ", "-")}-quadratic-work.pdf`,
              mimeType: "application/pdf",
              sizeBytes: 740_000 + index * 125_000,
            },
          ]
        : [],
    };
  },
);
