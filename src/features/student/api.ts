import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_STUDENT_DASHBOARD } from "./demo-data";
import type { StudentDashboard } from "./types";

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
const StudentService = {
  getDashboard: async (): Promise<StudentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return DEMO_STUDENT_DASHBOARD;
    }

    throw new Error(
      "StudentService.getDashboard: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },
};

export default StudentService;
