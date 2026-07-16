import { z } from "zod";

const attachmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  url: z.string().optional(),
});

export const assignmentFormSchema = z
  .object({
    contextId: z.string().min(1, "Select a class"),
    subjectId: z.string().min(1, "Select a subject"),
    title: z
      .string()
      .trim()
      .min(3, "Enter an assignment title")
      .max(120, "Keep the title under 120 characters"),
    description: z.string().trim().max(500).default(""),
    contentType: z.enum(["typed", "files"]),
    contentText: z.string().default(""),
    attachments: z.array(attachmentSchema).max(5),
    dueAt: z.string().min(1, "Select a due date and time"),
    totalMarks: z.string().default(""),
    submissionType: z.enum(["document", "image", "both"]),
    allowMultipleFiles: z.boolean(),
    allowLateSubmission: z.boolean(),
  })
  .superRefine((values, context) => {
    if (
      values.contentType === "typed" &&
      values.contentText.trim().length < 3
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contentText"],
        message: "Enter the assignment questions or instructions",
      });
    }

    if (values.contentType === "files" && values.attachments.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["attachments"],
        message: "Attach at least one assignment file",
      });
    }

    if (
      values.dueAt &&
      new Date(values.dueAt.replace(" ", "T")) <= new Date()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueAt"],
        message: "The due date must be in the future",
      });
    }

    if (values.totalMarks !== "") {
      const marks = Number(values.totalMarks);
      if (!Number.isFinite(marks) || marks <= 0 || marks > 10000) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["totalMarks"],
          message: "Enter a valid total mark",
        });
      }
    }
  });
