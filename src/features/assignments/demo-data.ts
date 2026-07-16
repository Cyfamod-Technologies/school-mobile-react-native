import { addDays, addHours, subDays } from "date-fns";
import type {
  AssignmentSubmission,
  StudentAssignment,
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

export const DEMO_STUDENT_ASSIGNMENT_ADMISSION_NUMBER = "DIS006-2024/2025/83";

const aishaAssignments: StudentAssignment[] = [
  {
    id: "student-assignment-quadratic-equations",
    title: "Quadratic equations practice",
    description: "Complete all questions and show each step of your working.",
    teacherName: "Mr. Chisom Adeyemi",
    subject: { id: "subject-mathematics", name: "Mathematics" },
    context: {
      className: "SS 2",
      classArm: "Commercial",
      session: "2024/2025",
      term: "3rd",
    },
    contentType: "typed",
    contentText:
      "1. Solve x² + 5x + 6 = 0.\n\n2. Factorise 2x² - 7x + 3.\n\n3. Explain how the discriminant determines the number of roots.",
    attachments: [],
    assignedAt: subDays(now, 2).toISOString(),
    dueAt: addDays(now, 2).toISOString(),
    totalMarks: 20,
    submissionType: "both",
    allowMultipleFiles: true,
    allowLateSubmission: false,
    allowResubmission: true,
  },
  {
    id: "student-assignment-market-structures",
    title: "Market structures worksheet",
    description: "Use real-world examples where possible.",
    teacherName: "Mrs. Amara Okeke",
    subject: { id: "subject-economics", name: "Economics" },
    context: {
      className: "SS 2",
      classArm: "Commercial",
      session: "2024/2025",
      term: "3rd",
    },
    contentType: "files",
    attachments: [
      {
        id: "file-market-worksheet-student",
        name: "Market-structures-worksheet.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1_480_000,
      },
    ],
    assignedAt: subDays(now, 4).toISOString(),
    dueAt: addHours(now, 18).toISOString(),
    totalMarks: 15,
    submissionType: "document",
    allowMultipleFiles: false,
    allowLateSubmission: true,
    allowResubmission: true,
    submission: {
      id: "student-submission-market-structures",
      submittedAt: subDays(now, 1).toISOString(),
      isLate: false,
      attemptNumber: 1,
      attachments: [
        {
          id: "student-file-market-structures",
          name: "Aisha-market-structures.pdf",
          mimeType: "application/pdf",
          sizeBytes: 920_000,
        },
      ],
    },
  },
  {
    id: "student-assignment-motion-graphs",
    title: "Motion graphs",
    description: "Draw each graph neatly and label both axes.",
    teacherName: "Mr. David Nwosu",
    subject: { id: "subject-physics", name: "Physics" },
    context: {
      className: "SS 2",
      classArm: "Commercial",
      session: "2024/2025",
      term: "3rd",
    },
    contentType: "typed",
    contentText:
      "Sketch displacement-time and velocity-time graphs for an object accelerating uniformly from rest.",
    attachments: [],
    assignedAt: subDays(now, 8).toISOString(),
    dueAt: subDays(now, 1).toISOString(),
    totalMarks: 10,
    submissionType: "image",
    allowMultipleFiles: true,
    allowLateSubmission: false,
    allowResubmission: false,
  },
];

const ibrahimAssignments: StudentAssignment[] = [
  {
    id: "student-assignment-comprehension",
    title: "Comprehension and summary",
    teacherName: "Mrs. Nnenna James",
    subject: { id: "subject-english", name: "English Language" },
    context: {
      className: "JSS 3",
      classArm: "Gold",
      session: "2024/2025",
      term: "3rd",
    },
    contentType: "typed",
    contentText:
      "Read the passage in chapter 8 and answer questions 1–6. Write a five-sentence summary of the main idea.",
    attachments: [],
    assignedAt: subDays(now, 1).toISOString(),
    dueAt: addDays(now, 3).toISOString(),
    totalMarks: 20,
    submissionType: "document",
    allowMultipleFiles: false,
    allowLateSubmission: false,
    allowResubmission: true,
  },
  {
    id: "student-assignment-basic-science",
    title: "Simple machines around us",
    teacherName: "Mr. David Nwosu",
    subject: { id: "subject-basic-science", name: "Basic Science" },
    context: {
      className: "JSS 3",
      classArm: "Gold",
      session: "2024/2025",
      term: "3rd",
    },
    contentType: "typed",
    contentText:
      "Find and photograph three simple machines at home. Label the type of machine shown in each photo.",
    attachments: [],
    assignedAt: subDays(now, 3).toISOString(),
    dueAt: addDays(now, 1).toISOString(),
    totalMarks: 15,
    submissionType: "image",
    allowMultipleFiles: true,
    allowLateSubmission: true,
    allowResubmission: true,
    submission: {
      id: "student-submission-basic-science",
      submittedAt: subDays(now, 1).toISOString(),
      isLate: false,
      attemptNumber: 1,
      attachments: [
        {
          id: "student-file-simple-machines",
          name: "Simple-machines.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 1_240_000,
        },
      ],
    },
  },
  {
    id: "student-assignment-fractions",
    title: "Fractions revision",
    teacherName: "Mrs. Grace Bello",
    subject: { id: "subject-mathematics", name: "Mathematics" },
    context: {
      className: "JSS 3",
      classArm: "Gold",
      session: "2024/2025",
      term: "3rd",
    },
    contentType: "files",
    attachments: [
      {
        id: "file-fractions-revision",
        name: "Fractions-revision.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        sizeBytes: 640_000,
      },
    ],
    assignedAt: subDays(now, 6).toISOString(),
    dueAt: subDays(now, 2).toISOString(),
    totalMarks: 10,
    submissionType: "both",
    allowMultipleFiles: true,
    allowLateSubmission: true,
    allowResubmission: false,
  },
];

export const DEMO_STUDENT_ASSIGNMENTS_BY_ADMISSION: Record<
  string,
  StudentAssignment[]
> = {
  [DEMO_STUDENT_ASSIGNMENT_ADMISSION_NUMBER]: aishaAssignments,
  "DIS006-2024/2025/84": ibrahimAssignments,
};
