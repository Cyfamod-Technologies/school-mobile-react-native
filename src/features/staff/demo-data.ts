import type { StaffDashboard } from "./types";

export const DEMO_STAFF_DASHBOARD: StaffDashboard = {
  assignedClassesCount: 4,
  subjectsCount: 3,
  profile: {
    name: "Demo Staff",
    email: "demo.staff@cyfamod.com",
    phone: "+234-000-000-0000",
    role: "Teacher",
    address: "Not specified",
  },
  classes: [
    {
      className: "SS 3",
      arm: "A",
      session: "2024/2025",
      subjects: ["Physics"],
    },
    {
      className: "SS 2",
      arm: "A",
      session: "2024/2025",
      subjects: ["Physics", "English Language", "Agric Science", "Chemistry"],
    },
    {
      className: "SS 1",
      arm: "B",
      session: "2024/2025",
      subjects: ["Agric Science"],
    },
    {
      className: "Primary 3",
      arm: "Main",
      session: "2024/2025",
      subjects: ["Civic Education"],
    },
  ],
};
