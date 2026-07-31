import { z } from "zod";

/**
 * Whether `pin` is required depends on the school's `require_pin_for_pdf_download`
 * setting (`GET /student/sessions`'s `meta`, toggled from the staff app's
 * result settings) — when a school has turned it off, the PIN is optional.
 */
export function createResultRequestSchema(requirePin: boolean) {
  return z.object({
    session: z.string().min(1, "Select a session"),
    term: z.string().min(1, "Select a term"),
    pin: requirePin
      ? z.string().trim().min(4, "Result PIN must be at least 4 characters")
      : z.string().trim(),
  });
}

export const studentProfileSchema = z.object({
  admissionNumber: z.string().min(1, "Admission number is required"),
  fullName: z.string().min(2, "Full name is required"),
  email: z.union([
    z.literal(""),
    z.string().email("Enter a valid email address"),
  ]),
  phone: z.string(),
  address: z.string(),
  // `first_name`/`last_name` are required by POST /student/parent;
  // `middle_name` is nullable there, so it stays optional here.
  guardianFirstName: z.string().min(1, "Guardian first name is required"),
  guardianMiddleName: z.string(),
  guardianLastName: z.string().min(1, "Guardian last name is required"),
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
  guardianFirstName: true,
  guardianMiddleName: true,
  guardianLastName: true,
  email: true,
  guardianPhone: true,
});

export type ResultRequestFormValues = z.infer<
  ReturnType<typeof createResultRequestSchema>
>;
export type StudentProfileFormValues = z.infer<typeof studentProfileSchema>;
export type EditablePersonalInfoFormValues = z.infer<
  typeof editablePersonalInfoSchema
>;
export type EditableGuardianInfoFormValues = z.infer<
  typeof editableGuardianInfoSchema
>;
