import type { Token, User } from "./types";

export const DEMO_CREDENTIALS = {
  staff: { email: "demo.staff@cyfamod.com", password: "demo1234" },
  parent: { email: "demo.parent@cyfamod.com", password: "demo1234" },
  student: { admissionNumber: "DEMO-0001", password: "demo1234" },
} as const;

export const DEMO_USERS: Record<"staff" | "parent", User> = {
  staff: { email: DEMO_CREDENTIALS.staff.email, full_name: "Demo Staff" },
  parent: { email: DEMO_CREDENTIALS.parent.email, full_name: "Demo Parent" },
};

export const DEMO_TOKEN: Token = { access: "demo-token" };
