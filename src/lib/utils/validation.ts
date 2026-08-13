import { z } from "zod";

/**
 * Phone numbers are accepted between these lengths, counted after formatting
 * characters are stripped.
 *
 * 11 is a local Nigerian number (`08012345678`); 14 is the same number in
 * international form (`+2348012345678`), whose 13 digits plus the `+` is the
 * longest shape in use. Anything shorter is a truncated entry, anything
 * longer is a typo.
 */
export const PHONE_MIN_LENGTH = 11;
export const PHONE_MAX_LENGTH = 14;

/**
 * Strips the characters people type for readability — spaces, dashes,
 * brackets, dots — so `0801 234 5678` is measured as the 11 digits it is
 * rather than rejected for its spaces. A leading `+` is kept, because it
 * counts toward the 14.
 */
export function normalizePhone(value: string) {
  return value.trim().replace(/[\s()\-.]/g, "");
}

const PHONE_MESSAGE = `Enter a valid phone number`;
// const PHONE_MESSAGE = `Enter a valid phone number (${PHONE_MIN_LENGTH}–${PHONE_MAX_LENGTH} digits)`;

/**
 * A required phone field.
 *
 * Validates the normalized value, so formatting never causes a false
 * rejection, and checks the shape as well as the length — `+` only ever
 * leads, and everything after it is a digit.
 */
export const phoneSchema = (message = PHONE_MESSAGE) =>
  z
    .string()
    .refine(
      (value) => /^\+?\d+$/.test(normalizePhone(value)),
      "Phone number can only contain digits, with an optional leading +",
    )
    .refine(
      (value) => normalizePhone(value).length >= PHONE_MIN_LENGTH,
      message,
    )
    .refine(
      (value) => normalizePhone(value).length <= PHONE_MAX_LENGTH,
      message,
    );

/**
 * A phone field that may be left blank. An empty string passes; anything
 * typed has to be a valid number, so a half-entered value can't be saved.
 */
export const optionalPhoneSchema = (message = PHONE_MESSAGE) =>
  z.union([z.literal(""), phoneSchema(message)]);
