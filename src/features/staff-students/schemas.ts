import { z } from "zod";

/**
 * Student information edit form. Fields are permissive strings (the record is
 * partial and staff may leave items blank). Location/blood-group values are the
 * display **name** (the backend stores nationality/state/lga as strings and
 * resolves blood group by name). `session`/`term`/`section` are shown read-only
 * in the sheet (this endpoint can't update them) but remain here so the read
 * view can render from form state. Guardian fields live in
 * {@link guardianInfoSchema} — they belong to the parent record, not the
 * student, and save through a separate endpoint.
 */
export const studentInfoSchema = z.object({
  gender: z.string(),
  dateOfBirth: z.string(),
  nationality: z.string(),
  stateOfOrigin: z.string(),
  lgaOfOrigin: z.string(),
  bloodGroup: z.string(),
  admissionDate: z.string(),
  session: z.string(),
  term: z.string(),
  section: z.string(),
  house: z.string(),
  club: z.string(),
  address: z.string(),
  medicalInformation: z.string(),
});

export type StudentInfoFormValues = z.infer<typeof studentInfoSchema>;

/**
 * Guardian edit form — maps to `PUT /parents/{parent}`. `phone` is required by
 * the backend (unique per school); `email` is optional but validated when
 * present since it's unique on the linked user account.
 */
export const guardianInfoSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().min(1, "Phone number is required"),
  email: z.string().email("Enter a valid email").or(z.literal("")),
});

export type GuardianInfoFormValues = z.infer<typeof guardianInfoSchema>;

/**
 * Attendance edit form. Both fields are display counters typed as free-form
 * numeric strings — there's no persistence endpoint behind this sheet yet,
 * so validation just keeps the inputs numeric.
 */
export const attendanceSummarySchema = z.object({
  presentCount: z.string().regex(/^\d*$/, "Enter a whole number"),
  absentCount: z.string().regex(/^\d*$/, "Enter a whole number"),
});

export type AttendanceSummaryFormValues = z.infer<
  typeof attendanceSummarySchema
>;

/** Term comments edit form — the two free-text comment fields. */
export const termCommentsSchema = z.object({
  classTeacherComment: z.string(),
  principalComment: z.string(),
});

export type TermCommentsFormValues = z.infer<typeof termCommentsSchema>;

/** Session/term selection required before generating a result PIN. */
export const resultPinRequestSchema = z.object({
  sessionId: z.string().min(1, "Select a session"),
  termId: z.string().min(1, "Select a term"),
});

export type ResultPinRequestFormValues = z.infer<typeof resultPinRequestSchema>;

/** Session/term selection required before opening skill ratings. */
export const skillRatingRequestSchema = z.object({
  sessionId: z.string().min(1, "Select a session"),
  termId: z.string().min(1, "Select a term"),
});

export type SkillRatingRequestFormValues = z.infer<
  typeof skillRatingRequestSchema
>;
