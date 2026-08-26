import { Platform } from "react-native";
import * as Application from "expo-application";
import { isAxiosError } from "axios";
import { axiosInstance } from "~/lib/config/axios";
import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { appRoute } from "~/lib/config/features";
import { reportSilentFailure } from "~/lib/utils/error-reporting";
import type { AppVersionConfig } from "./types";

/**
 * The build number of the *installed binary* — Android `versionCode`, iOS
 * `CFBundleVersion`.
 *
 * Read from the native project rather than from `Constants.expoConfig`,
 * because EAS injects its auto-incremented number into the native project at
 * build time and never writes it back into the config. `extra.build.number`
 * therefore reports the `APP_BUILD_NUMBER` fallback of `1` while the shipped
 * binary is on `8`.
 *
 * Returns `null` where the value is unavailable or unparseable, which callers
 * treat as "skip the check" rather than "you are up to date".
 */
export function getInstalledBuildNumber(): number | null {
  const parsed = Number.parseInt(Application.nativeBuildVersion ?? "", 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

class AppVersionService {
  /**
   * Fetch the latest published build number from the backend.
   * Uses the public (unauthenticated) axios instance — this check runs
   * before the user logs in.
   * Fails open (returns null) so a missing / erroring endpoint never
   * blocks the app.
   */
  static getLatestBuild = async (): Promise<AppVersionConfig | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      // Report the installed build so ForceUpdateModal never fires mid-demo.
      const installed = getInstalledBuildNumber();
      return installed === null ? null : { build: installed };
    }

    try {
      const { data } = await axiosInstance.get<AppVersionConfig>(
        "/get-app-version",
        { params: { app: appRoute, platform: Platform.OS } },
      );

      // Coerce rather than trust: a backend that answers with `"9"`, `null`,
      // or an error envelope must not be able to make `latest > installed`
      // compare as `NaN > 8` and silently disable the check.
      const build = Number(data?.build);
      return Number.isSafeInteger(build) && build > 0 ? { build } : null;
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
