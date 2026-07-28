import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import type { ResultPageSettings, SchoolBranding } from "./types";

interface BackendSchool {
  name?: string | null;
  logo_url?: string | null;
}

interface BackendResultPageSettings {
  comment_mode?: "manual" | "range" | null;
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

  /**
   * `GET /settings/result-page`. Only `comment_mode` is consumed today (it
   * gates whether term comments are auto-generated or free text) — extend
   * this mapping if the other display toggles are needed later.
   */
  getResultPageSettings: async (): Promise<ResultPageSettings> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return { commentMode: "manual" };
    }

    const { data } = await axiosPrivate.get<{
      data: BackendResultPageSettings;
    }>("/settings/result-page");
    return {
      commentMode: data.data.comment_mode === "range" ? "range" : "manual",
    };
  },
};

export default SchoolService;
