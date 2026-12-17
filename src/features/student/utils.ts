import { Platform } from "react-native";
import type { StudentProfile } from "./types";

/**
 * Joins the three name columns for display only — an avatar's initials, a
 * greeting, a PDF filename. Nothing derived here is ever written back: the
 * profile stores `firstName`/`middleName`/`lastName` and posts those, because
 * a joined string can't be split back apart without guessing (see the
 * `v1.2.1-b10` release record).
 */
export function formatFullName(name: {
  firstName: string;
  middleName?: string;
  lastName: string;
}): string {
  return [name.firstName, name.middleName, name.lastName]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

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

/**
 * Where "Download" put the result, in words a student can follow — the
 * locations differ per platform (see `saveToDeviceSilently` in `./api`), and
 * "where did my result go?" is the complaint the in-app viewer exists for.
 */
export function getSavedResultMessage(): string {
  return Platform.OS === "ios"
    ? "Saved. Find it in the Files app under On My iPhone."
    : "Saved to your Downloads folder.";
}
