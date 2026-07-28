import { z } from "zod";

export const resultRequestSchema = z.object({
  session: z.string().min(1, "Select a session"),
  term: z.string().min(1, "Select a term"),
  pin: z.string().trim().min(4, "Result PIN must be at least 4 characters"),
});

export const studentProfileSchema = z.object({
  admissionNumber: z.string().min(1, "Admission number is required"),
  fullName: z.string().min(2, "Full name is required"),
  email: z.union([
    z.literal(""),
    z.string().email("Enter a valid email address"),
  ]),
  phone: z.string(),
  address: z.string(),
  guardianName: z.string(),
  guardianPhone: z.union([
    z.literal(""),
    z.string().min(7, "Enter a valid guardian phone number"),
  ]),
  profileImageUrl: z.string().optional(),
  session: z.string(),
  term: z.string(),
  class: z.string(),
  classArm: z.string(),
  dateOfBirth: z.string(),
  gender: z.string(),
  nationality: z.string(),
  stateOfOrigin: z.string(),
  lgaOfOrigin: z.string(),
  bloodGroupId: z.string(),
  schoolName: z.string(),
});

// Personal info + bio data are edited together by the student in one form.
export const editablePersonalInfoSchema = studentProfileSchema.pick({
  fullName: true,
  address: true,
  profileImageUrl: true,
  dateOfBirth: true,
  gender: true,
  nationality: true,
  stateOfOrigin: true,
  lgaOfOrigin: true,
  bloodGroupId: true,
});

// Guardian contact details are edited in their own form, submitted
// separately from personal info even though both post to the same API.
export const editableGuardianInfoSchema = studentProfileSchema.pick({
  guardianName: true,
  email: true,
  guardianPhone: true,
});

export type ResultRequestFormValues = z.infer<typeof resultRequestSchema>;
export type StudentProfileFormValues = z.infer<typeof studentProfileSchema>;
export type EditablePersonalInfoFormValues = z.infer<
  typeof editablePersonalInfoSchema
>;
export type EditableGuardianInfoFormValues = z.infer<
  typeof editableGuardianInfoSchema
>;
