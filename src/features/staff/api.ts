import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_STAFF_DASHBOARD } from "./demo-data";
import type { StaffDashboard, StaffProfile } from "./types";

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
let demoProfile: StaffProfile = DEMO_STAFF_DASHBOARD.profile;

const StaffService = {
  getDashboard: async (): Promise<StaffDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { ...DEMO_STAFF_DASHBOARD, profile: demoProfile };
    }

    throw new Error(
      "StaffService.getDashboard: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },

  // Staff accounts are trusted — profile edits apply immediately, unlike
  // the student/parent edit-request approval flow.
  updateProfile: async (data: StaffProfile): Promise<StaffProfile> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      demoProfile = data;
      return demoProfile;
    }

    throw new Error(
      "StaffService.updateProfile: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo behavior.",
    );
  },
};

export default StaffService;
