import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import type { ResultPageSettings, SchoolBranding } from "./types";

interface BackendSchool {
  name?: string | null;
  logo_url?: string | null;
}

interface BackendResultPageSettings {
  comment_mode?: "manual" | "range" | null;
  require_pin_for_pdf_download?: boolean | null;
}

export interface UpdateResultPageSettingsParams {
  requirePinForPdfDownload?: boolean;
  commentMode?: "manual" | "range";
}

let demoRequirePinForPdfDownload = true;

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
   * `GET /settings/result-page`. Only `comment_mode` and
   * `require_pin_for_pdf_download` are consumed today — extend this mapping
   * if the other display toggles are needed later.
   */
  getResultPageSettings: async (): Promise<ResultPageSettings> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return {
        commentMode: "manual",
        requirePinForPdfDownload: demoRequirePinForPdfDownload,
      };
    }

    const { data } = await axiosPrivate.get<{
      data: BackendResultPageSettings;
    }>("/settings/result-page");
    return {
      commentMode: data.data.comment_mode === "range" ? "range" : "manual",
      requirePinForPdfDownload: data.data.require_pin_for_pdf_download ?? true,
    };
  },

  /**
   * `PUT /settings/result-page` is a partial update — every field is
   * `sometimes` on the backend, so only the keys actually passed here are
   * sent, leaving every other result-page setting untouched.
   */
  updateResultPageSettings: async (
    params: UpdateResultPageSettingsParams,
  ): Promise<ResultPageSettings> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      if (params.requirePinForPdfDownload !== undefined) {
        demoRequirePinForPdfDownload = params.requirePinForPdfDownload;
      }
      return {
        commentMode: "manual",
        requirePinForPdfDownload: demoRequirePinForPdfDownload,
      };
    }

    const payload: Record<string, boolean | string> = {};
    if (params.requirePinForPdfDownload !== undefined) {
      payload.require_pin_for_pdf_download = params.requirePinForPdfDownload;
    }
    if (params.commentMode !== undefined) {
      payload.comment_mode = params.commentMode;
    }

    const { data } = await axiosPrivate.put<{
      data: BackendResultPageSettings;
    }>("/settings/result-page", payload);
    return {
      commentMode: data.data.comment_mode === "range" ? "range" : "manual",
      requirePinForPdfDownload: data.data.require_pin_for_pdf_download ?? true,
    };
  },
};

export default SchoolService;
