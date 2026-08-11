import type { StudentDashboard, StudentSummary } from "./types";
import { formatFullName } from "./utils";

export const DEMO_STUDENT_DASHBOARD: StudentDashboard = {
  profile: {
    admissionNumber: "DIS006-2024/2025/83",
    firstName: "Aisha",
    middleName: "",
    lastName: "Abdullahi",
    email: "aisha.abdullahi@student.cyfamod.test",
    phone: "+234 801 234 5678",
    address: "12 School Road, Lagos",
    guardianFirstName: "Halima",
    guardianMiddleName: "",
    guardianLastName: "Abdullahi",
    guardianPhone: "+234 802 345 6789",
    session: "2024/2025",
    term: "3rd",
    class: "SS 2",
    classArm: "Commercial",
    dateOfBirth: "2008-04-12",
    gender: "female",
    nationality: "Nigerian",
    stateOfOrigin: "Lagos",
    lgaOfOrigin: "Ikeja",
    bloodGroupId: "demo-blood-group-o-positive",
    schoolName: "Bright Future Academy",
  },
  currentSessionId: "demo-session-2024",
  currentTermId: "demo-term-3",
  subjects: [
    "Christian Religious Studies",
    "Agricultural Science",
    "Chemistry",
    "Literature in English",
    "Mathematics",
    "Civic Education",
    "Business Studies",
    "Physical Education",
    "Commerce",
    "Biology",
    "History",
    "Computer Studies",
    "Geography",
    "English Language",
    "Economics",
    "Music",
    "Fine Arts",
    "French",
    "Islamic Religious Studies",
    "Accounting",
    "Government",
    "Physics",
  ],
};

const DEMO_SECOND_CHILD_DASHBOARD: StudentDashboard = {
  profile: {
    admissionNumber: "DIS006-2024/2025/84",
    firstName: "Ibrahim",
    middleName: "",
    lastName: "Abdullahi",
    email: "ibrahim.abdullahi@student.cyfamod.test",
    phone: "+234 803 456 7890",
    address: "12 School Road, Lagos",
    guardianFirstName: "Halima",
    guardianMiddleName: "",
    guardianLastName: "Abdullahi",
    guardianPhone: "+234 802 345 6789",
    session: "2024/2025",
    term: "3rd",
    class: "JSS 3",
    classArm: "Gold",
    // Left blank on purpose so demo mode also shows the "complete your
    // bio-data" flow for this child.
    dateOfBirth: "",
    gender: "",
    nationality: "",
    stateOfOrigin: "",
    lgaOfOrigin: "",
    bloodGroupId: "",
    schoolName: "Bright Future Academy",
  },
  currentSessionId: "demo-session-2024",
  currentTermId: "demo-term-3",
  subjects: [
    "Christian Religious Studies",
    "Basic Science",
    "Mathematics",
    "Civic Education",
    "Business Studies",
    "Physical Education",
    "English Language",
    "French",
    "Computer Studies",
  ],
};

/** Keyed by admissionNumber — one entry per child a demo parent can view. */
export const DEMO_CHILD_DASHBOARDS: Record<string, StudentDashboard> = {
  [DEMO_STUDENT_DASHBOARD.profile.admissionNumber]: DEMO_STUDENT_DASHBOARD,
  [DEMO_SECOND_CHILD_DASHBOARD.profile.admissionNumber]:
    DEMO_SECOND_CHILD_DASHBOARD,
};

/** Children list surfaced to a demo parent's profile/child switcher. */
export const DEMO_PARENT_CHILDREN: StudentSummary[] = Object.values(
  DEMO_CHILD_DASHBOARDS,
).map(({ profile }) => ({
  admissionNumber: profile.admissionNumber,
  fullName: formatFullName(profile),
  class: profile.class,
  classArm: profile.classArm,
  profileImageUrl: profile.profileImageUrl,
}));
