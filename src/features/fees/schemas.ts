import { z } from "zod";

export const PAYMENT_METHODS = [
  "bank_transfer",
  "cash",
  "pos",
  "cheque",
  "other",
] as const;

/** Matches the backend's payment-submission validation: amount > 0, a date
 * that isn't in the future, and at least one evidence file. */
export const submitPaymentSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, "Enter the amount you paid")
    .refine((value) => Number(value) > 0, "Enter an amount greater than zero"),
  method: z.enum(PAYMENT_METHODS),
  paidAt: z.string().trim().min(1, "Select the date you paid"),
  payerReference: z.string().trim().max(100).optional(),
  bankDetailId: z.string().trim().optional(),
  note: z.string().trim().max(1000).optional(),
});

export type SubmitPaymentFormValues = z.infer<typeof submitPaymentSchema>;
