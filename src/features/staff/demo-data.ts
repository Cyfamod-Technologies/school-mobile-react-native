import type { StaffDashboard } from "./types";

export const DEMO_STAFF_DASHBOARD: StaffDashboard = {
  currentSessionId: "demo-session-2024",
  currentSession: "2024/2025",
  currentTermId: "demo-term-3",
  currentTerm: "3rd",
  assignedClassesCount: 4,
  subjectsCount: 3,
  profile: {
    name: "Demo Staff",
    email: "demo.staff@cyfamod.com",
    phone: "+234-000-000-0000",
    role: "Teacher",
    address: "Not specified",
    gender: "female",
    qualifications: "B.Ed., M.Ed.",
    employmentStartDate: "2021-11-13",
  },
  classes: [
    {
      className: "SS 3",
      arm: "A",
      session: "2024/2025",
      subjects: ["Physics"],
      taughtSubjectIds: ["demo-subject-physics"],
      classId: "demo-class-ss3",
      classArmId: "demo-arm-ss3-a",
      isClassTeacher: false,
    },
    {
      // Class teacher: `subjects` lists the class's whole curriculum the way
      // the backend sends it, but only Physics is actually taught here.
      className: "SS 2",
      arm: "A",
      session: "2024/2025",
      subjects: ["Physics", "English Language", "Agric Science", "Chemistry"],
      taughtSubjectIds: ["demo-subject-physics"],
      classId: "demo-class-ss2",
      classArmId: "demo-arm-ss2-a",
      isClassTeacher: true,
    },
    {
      className: "SS 1",
      arm: "B",
      session: "2024/2025",
      subjects: ["Agric Science"],
      taughtSubjectIds: ["demo-subject-agric"],
      classId: "demo-class-ss1",
      classArmId: "demo-arm-ss1-b",
      isClassTeacher: false,
    },
    {
      className: "Primary 3",
      arm: "Main",
      session: "2024/2025",
      subjects: ["Civic Education"],
      taughtSubjectIds: ["demo-subject-civic"],
      classId: "demo-class-primary3",
      classArmId: "demo-arm-primary3-main",
      isClassTeacher: false,
    },
  ],
};
