import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_PARENT_DASHBOARD } from "./demo-data";
import type { ParentDashboard } from "./types";

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
const ParentService = {
  getDashboard: async (): Promise<ParentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return DEMO_PARENT_DASHBOARD;
    }

    throw new Error(
      "ParentService.getDashboard: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },
};

export default ParentService;
