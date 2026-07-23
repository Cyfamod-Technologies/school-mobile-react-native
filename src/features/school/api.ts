import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import type { SchoolBranding } from "./types";

interface BackendSchool {
  name?: string | null;
  logo_url?: string | null;
}

const SchoolService = {
  /**
   * Staff-side branding. `/staff/dashboard` (the teacher path) doesn't
   * return school info, so this hits the standalone `GET /school` endpoint
   * directly — available to every sanctum-authenticated staff/admin user
   * regardless of role.
   */
  getSchoolBranding: async (): Promise<SchoolBranding> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return { name: "Bright Future Academy" };
    }

    const { data } = await axiosPrivate.get<{ school: BackendSchool }>(
      "/school",
    );
    return {
      name: data.school.name ?? "",
      logoUrl: data.school.logo_url ?? undefined,
    };
  },
};

export default SchoolService;
