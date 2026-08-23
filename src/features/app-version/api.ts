import Constants from "expo-constants";
import { isAxiosError } from "axios";
import { axiosInstance } from "~/lib/config/axios";
import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { reportSilentFailure } from "~/lib/utils/error-reporting";
import type { AppVersionConfig } from "./types";

class AppVersionService {
  /**
   * Fetch the minimum required app version from the backend.
   * Uses the public (unauthenticated) axios instance — this check runs
   * before the user logs in.
   * Fails open (returns null) so a missing / erroring endpoint never
   * blocks the app.
   */
  static getMinRequiredVersion = async (): Promise<AppVersionConfig | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      // Report the current app version so ForceUpdateModal never fires
      // mid-demo.
      return { version: Constants.expoConfig?.version ?? "1.0.0" };
    }

    try {
      const { data } =
        await axiosInstance.get<AppVersionConfig>("/get-app-version");
      return data ?? null;
    } catch (error) {
      // 404 = endpoint not wired up yet — expected on a template checkout,
      // not worth reporting. Anything else (5xx, malformed response, a
      // genuine network error) fails open the same way, but is reported
      // first so a real backend regression here doesn't go unnoticed purely
      // because this check has nothing user-facing to break.
      if (!isAxiosError(error) || error.response?.status !== 404) {
        await reportSilentFailure(error, {
          tags: { type: "app_version_check_failed" },
        });
      }
      return null;
    }
  };
}

export default AppVersionService;
