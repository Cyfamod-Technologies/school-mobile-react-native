import type { StudentProfile } from "./types";

const REQUIRED_BIODATA_FIELDS = [
  "email",
  "address",
  "guardianFirstName",
  "guardianLastName",
  "guardianPhone",
] as const satisfies (keyof StudentProfile)[];

export function isBiodataComplete(profile: StudentProfile): boolean {
  return REQUIRED_BIODATA_FIELDS.every(
    (field) => (profile[field] ?? "").toString().trim().length > 0,
  );
}
