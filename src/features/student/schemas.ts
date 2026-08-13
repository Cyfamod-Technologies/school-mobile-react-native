import { z } from "zod";
import { optionalPhoneSchema } from "~/lib/utils/validation";
import { endOfDay, isValid, parseISO } from "date-fns";

/**
 * Rejects a "yyyy-MM-dd" date that falls after today. An empty string passes —
 * the field is optional and blank means "not provided yet" — as does anything
 * unparseable, which is left to whatever else validates the format, so a typo
 * doesn't get reported as a date-of-birth-in-the-future error.
 *
 * Compared against the end of today so a birth date recorded earlier today in
 * a timezone ahead of the device's is not treated as being in the future.
 */
function isNotInTheFuture(schema: z.ZodString) {
  return schema.refine((value) => {
    if (!value) return true;
    const parsed = parseISO(value);
    return !isValid(parsed) || parsed <= endOfDay(new Date());
  }, "Date of birth cannot be in the future");
}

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
  // Mirrors the backend's three columns. `first_name`/`last_name` are what
  // `POST /student/profile/update` writes; `middle_name` is nullable there,
  // so it stays optional here.
  firstName: z.string().min(1, "First name is required"),
  middleName: z.string(),
  lastName: z.string().min(1, "Last name is required"),
  email: z.union([
    z.literal(""),
    z.string().email("Enter a valid email address"),
  ]),
  // Unvalidated on purpose: students have no phone column of their own — the
  // mapper always sets this to "" and contact details live on the linked
  // parent — and it isn't in `editablePersonalInfoSchema`, so nothing can
  // type into it. Length rules belong on `guardianPhone` below.
  phone: z.string(),
  address: z.string(),
  // `first_name`/`last_name` are required by POST /student/parent;
  // `middle_name` is nullable there, so it stays optional here.
  guardianFirstName: z.string().min(1, "Guardian first name is required"),
  guardianMiddleName: z.string(),
  guardianLastName: z.string().min(1, "Guardian last name is required"),
  guardianPhone: optionalPhoneSchema(
    "Enter a valid guardian phone number (11–14 digits)",
  ),
  profileImageUrl: z.string().optional(),
  session: z.string(),
  term: z.string(),
  class: z.string(),
  classArm: z.string(),
  dateOfBirth: isNotInTheFuture(z.string()),
  gender: z.string(),
  nationality: z.string(),
  stateOfOrigin: z.string(),
  lgaOfOrigin: z.string(),
  bloodGroupId: z.string(),
  schoolName: z.string(),
});

// Personal info + bio data are edited together by the student in one form.
export const editablePersonalInfoSchema = studentProfileSchema.pick({
  firstName: true,
  middleName: true,
  lastName: true,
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
