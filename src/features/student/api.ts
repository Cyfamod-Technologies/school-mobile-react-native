import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_CHILD_DASHBOARDS, DEMO_STUDENT_DASHBOARD } from "./demo-data";
import type { StudentDashboard, StudentResultDownload } from "./types";

interface ValidateResultParams {
  session: string;
  term: string;
  pin: string;
}

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
const StudentService = {
  /**
   * `admissionNumber` is only passed when a parent is viewing a specific
   * child; a logged-in student always fetches their own dashboard.
   */
  getDashboard: async (admissionNumber?: string): Promise<StudentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      if (admissionNumber) {
        return DEMO_CHILD_DASHBOARDS[admissionNumber] ?? DEMO_STUDENT_DASHBOARD;
      }
      return DEMO_STUDENT_DASHBOARD;
    }

    throw new Error(
      "StudentService.getDashboard: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },

  validateResult: async ({
    session,
    term,
    pin,
  }: ValidateResultParams): Promise<StudentResultDownload> => {
    if (isDemoModeEnabled) {
      await demoDelay(450);

      if (!session || !term || pin.trim().length < 4) {
        throw new Error("Enter a valid session, term, and result PIN.");
      }

      return {
        fileName: `aisha-abdullahi-${session}-${term}-result.pdf`,
        url: "https://example.com/student-result.pdf",
      };
    }

    throw new Error(
      "StudentService.validateResult: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo behavior.",
    );
  },

  downloadResult: async (
    result: StudentResultDownload,
  ): Promise<StudentResultDownload> => {
    if (isDemoModeEnabled) {
      await demoDelay(450);
      return result;
    }

    throw new Error(
      "StudentService.downloadResult: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo behavior.",
    );
  },
};

export default StudentService;
