import { DEMO_PARENT_CHILDREN } from "~/features/student/demo-data";
import type { Token, User } from "./types";

export const DEMO_CREDENTIALS = {
  staff: { email: "demo.staff@cyfamod.com", password: "demo1234" },
  parent: { email: "demo.parent@cyfamod.com", password: "demo1234" },
  student: { admissionNumber: "DEMO-0001", password: "demo1234" },
} as const;

export const DEMO_USERS: Record<"staff" | "parent" | "student", User> = {
  staff: {
    email: DEMO_CREDENTIALS.staff.email,
    full_name: "Demo Staff",
    role: "staff",
  },
  parent: {
    email: DEMO_CREDENTIALS.parent.email,
    full_name: "Demo Parent",
    children: DEMO_PARENT_CHILDREN,
  },
  student: { email: "demo.student@cyfamod.com", full_name: "Demo Student" },
};

export const DEMO_TOKEN: Token = { access: "demo-token" };
