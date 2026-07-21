import { z } from "zod";

export const staffProfileSchema = z.object({
  name: z.string().min(2, "Full name is required"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().min(7, "Enter a valid phone number"),
  address: z.string().optional().default(""),
  gender: z.string().optional().default(""),
  qualifications: z.string().optional().default(""),
  employmentStartDate: z.string().optional().default(""),
});

export type StaffProfileFormValues = z.infer<typeof staffProfileSchema>;

export const adminSchoolProfileSchema = z.object({
  name: z.string().min(2, "Name is required"),
  schoolName: z.string().min(2, "School name is required"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().min(7, "Enter a valid phone number"),
  address: z.string().min(1, "Address is required"),
  studentPortalLink: z.string().optional().default(""),
  schoolDaysInTerm: z.string().optional().default(""),
  separateSkillCategoriesByClass: z.boolean().default(false),
  separateSkillsByClass: z.boolean().default(false),
});

export type AdminSchoolProfileFormValues = z.infer<
  typeof adminSchoolProfileSchema
>;
