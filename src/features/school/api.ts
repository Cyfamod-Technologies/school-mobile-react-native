import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { toDateInputValue } from "~/lib/utils/helpers";
import type { ResultPageSettings, SchoolBranding, SchoolPeriod } from "./types";

interface BackendPeriod {
  id?: string | null;
  name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  attendance_entry_mode?: "daily" | "manual" | null;
}

interface BackendSchool {
  name?: string | null;
  logo_url?: string | null;
  current_session?: BackendPeriod | null;
  current_term?: BackendPeriod | null;
}

/**
 * Drops partially-populated periods so callers can trust `id` and `name`.
 *
 * Dates are narrowed to "YYYY-MM-DD". `GET /school` returns the raw Eloquent
 * model, and `Term::$casts` types `start_date`/`end_date` as `datetime`, so
 * they serialize as full timestamps (`2026-04-20T00:00:00.000000Z`) — unlike
 * `/student/sessions`, which calls `toDateString()` itself. Callers compare
 * these as plain strings against a `yyyy-MM-dd` picker value, and
 * `"2026-04-20T00:00:00.000000Z" > "2026-04-20"` lexicographically, so an
 * un-narrowed bound would reject the term's own first day.
 */
const mapPeriod = (period?: BackendPeriod | null): SchoolPeriod | undefined =>
  period?.id && period.name
    ? {
        id: period.id,
        name: period.name,
        startDate: toDateInputValue(period.start_date),
        endDate: toDateInputValue(period.end_date),
        // Absent on `current_session` (the backend never selects the column
        // there) and simply passed through where it is present.
        attendanceEntryMode: period.attendance_entry_mode ?? undefined,
      }
    : undefined;

interface BackendResultPageSettings {
  print_text_percent?: number;
  print_spacing_percent?: number;
  comment_mode?: "manual" | "range" | null;
  require_pin_for_pdf_download?: boolean | null;
}

export interface UpdateResultPageSettingsParams {
  printTextPercent?: number;
  printSpacingPercent?: number;
  requirePinForPdfDownload?: boolean;
  commentMode?: "manual" | "range";
}

let demoRequirePinForPdfDownload = true;
let demoPrintTextPercent = 100;
let demoPrintSpacingPercent = 100;

const SchoolService = {
  /**
   * Staff-side branding and active session/term. `/staff/dashboard` (the
   * teacher path) doesn't return school info, so this hits the standalone
   * `GET /school` endpoint directly — available to every
   * sanctum-authenticated staff/admin user regardless of role.
   */
  getSchoolBranding: async (): Promise<SchoolBranding> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return {
        name: "Bright Future Academy",
        currentSession: { id: "demo-session-2024", name: "2024/2025" },
        currentTerm: {
          id: "demo-term-3",
          name: "3rd",
          startDate: "2025-04-22",
          endDate: "2025-07-25",
          attendanceEntryMode: "daily",
        },
      };
    }

    const { data } = await axiosPrivate.get<{ school: BackendSchool }>(
      "/school",
    );
    return {
      name: data.school.name ?? "",
      logoUrl: data.school.logo_url ?? undefined,
      currentSession: mapPeriod(data.school.current_session),
      currentTerm: mapPeriod(data.school.current_term),
    };
  },

  /**
   * School-wide result access and term-report print sizing settings.
   */
  getResultPageSettings: async (): Promise<ResultPageSettings> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return {
        printTextPercent: demoPrintTextPercent,
        printSpacingPercent: demoPrintSpacingPercent,
        commentMode: "manual",
        requirePinForPdfDownload: demoRequirePinForPdfDownload,
      };
    }

    const { data } = await axiosPrivate.get<{
      data: BackendResultPageSettings;
    }>("/settings/result-page");
    return {
      printTextPercent: Number(data.data.print_text_percent ?? 100),
      printSpacingPercent: Number(data.data.print_spacing_percent ?? 100),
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
      if (params.printTextPercent !== undefined)
        demoPrintTextPercent = params.printTextPercent;
      if (params.printSpacingPercent !== undefined)
        demoPrintSpacingPercent = params.printSpacingPercent;
      if (params.requirePinForPdfDownload !== undefined) {
        demoRequirePinForPdfDownload = params.requirePinForPdfDownload;
      }
      return {
        printTextPercent: demoPrintTextPercent,
        printSpacingPercent: demoPrintSpacingPercent,
        commentMode: "manual",
        requirePinForPdfDownload: demoRequirePinForPdfDownload,
      };
    }

    const payload: Record<string, boolean | string | number> = {};
    if (params.requirePinForPdfDownload !== undefined) {
      payload.require_pin_for_pdf_download = params.requirePinForPdfDownload;
    }
    if (params.printTextPercent !== undefined)
      payload.print_text_percent = params.printTextPercent;
    if (params.printSpacingPercent !== undefined)
      payload.print_spacing_percent = params.printSpacingPercent;
    if (params.commentMode !== undefined) {
      payload.comment_mode = params.commentMode;
    }

    const { data } = await axiosPrivate.put<{
      data: BackendResultPageSettings;
    }>("/settings/result-page", payload);
    return {
      printTextPercent: Number(data.data.print_text_percent ?? 100),
      printSpacingPercent: Number(data.data.print_spacing_percent ?? 100),
      commentMode: data.data.comment_mode === "range" ? "range" : "manual",
      requirePinForPdfDownload: data.data.require_pin_for_pdf_download ?? true,
    };
  },
};

export default SchoolService;
