import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_STAFF_DASHBOARD } from "./demo-data";
import type { StaffDashboard } from "./types";

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
const StaffService = {
  getDashboard: async (): Promise<StaffDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return DEMO_STAFF_DASHBOARD;
    }

    throw new Error(
      "StaffService.getDashboard: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },
};

export default StaffService;
