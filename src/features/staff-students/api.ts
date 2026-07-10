import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_STAFF_STUDENTS } from "./demo-data";
import type { StaffStudentDetail, StaffStudentFilters } from "./types";

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
const StaffStudentService = {
  getStudents: async (
    filters: StaffStudentFilters,
  ): Promise<StaffStudentDetail[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const search = filters.search?.trim().toLowerCase();

      return DEMO_STAFF_STUDENTS.filter((student) => {
        if (search && !student.fullName.toLowerCase().includes(search)) {
          return false;
        }
        if (filters.session && student.session !== filters.session) {
          return false;
        }
        if (filters.class && student.class !== filters.class) return false;
        if (filters.classArm && student.classArm !== filters.classArm) {
          return false;
        }
        return true;
      });
    }

    throw new Error(
      "StaffStudentService.getStudents: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },

  getStudentDetail: async (
    admissionNumber: string,
  ): Promise<StaffStudentDetail | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      return (
        DEMO_STAFF_STUDENTS.find(
          (student) => student.admissionNumber === admissionNumber,
        ) ?? null
      );
    }

    throw new Error(
      "StaffStudentService.getStudentDetail: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },
};

export default StaffStudentService;
