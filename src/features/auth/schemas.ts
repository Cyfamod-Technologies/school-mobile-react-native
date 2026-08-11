import { z } from "zod";
import { passwordRegex } from "~/lib/utils/constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().trim().min(1, "Password is required"),
});

/** Students log in with their admission number instead of an email. */
export const studentLoginSchema = z.object({
  admissionNumber: z.string().trim().min(1, "Admission number is required"),
  password: z.string().trim().min(1, "Password is required"),
});

/** Parents log in with email + password, same shape as staff. */
export const parentLoginSchema = loginSchema;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address"),
    token: z.string().min(1, "Enter the token from your reset link"),
    password: z
      .string()
      .trim()
      .min(8, "Password must be at least 8 characters")
      .regex(
        passwordRegex,
        "Must contain uppercase, lowercase, number, and special character",
      ),
    rePassword: z.string().trim().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.rePassword, {
    message: "Passwords do not match",
    path: ["rePassword"],
  });

/** In-app password change for a signed-in user — requires the current password. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().trim().min(1, "Current password is required"),
    newPassword: z
      .string()
      .trim()
      .min(8, "Password must be at least 8 characters")
      .regex(
        passwordRegex,
        "Must contain uppercase, lowercase, number, and special character",
      ),
    confirmNewPassword: z
      .string()
      .trim()
      .min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match",
    path: ["confirmNewPassword"],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type StudentLoginFormValues = z.infer<typeof studentLoginSchema>;
export type ParentLoginFormValues = z.infer<typeof parentLoginSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
