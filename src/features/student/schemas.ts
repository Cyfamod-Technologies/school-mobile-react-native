import { z } from "zod";

export const resultRequestSchema = z.object({
  session: z.string().min(1, "Select a session"),
  term: z.string().min(1, "Select a term"),
  pin: z.string().trim().min(4, "Result PIN must be at least 4 characters"),
});

export const studentProfileSchema = z.object({
  admissionNumber: z.string().min(1, "Admission number is required"),
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().min(7, "Enter a valid phone number"),
  address: z.string().min(3, "Address is required"),
  guardianName: z.string().min(2, "Guardian name is required"),
  guardianPhone: z.string().min(7, "Enter a valid guardian phone number"),
  profileImageUrl: z.string().optional(),
  session: z.string().min(1, "Session is required"),
  term: z.string().min(1, "Term is required"),
  class: z.string().min(1, "Class is required"),
  classArm: z.string().min(1, "Class arm is required"),
});

export type ResultRequestFormValues = z.infer<typeof resultRequestSchema>;
export type StudentProfileFormValues = z.infer<typeof studentProfileSchema>;
