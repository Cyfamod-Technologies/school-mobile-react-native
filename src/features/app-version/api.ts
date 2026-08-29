import axios, { isAxiosError } from "axios";
import { Platform } from "react-native";
import * as Application from "expo-application";
import {
  getFallbackApiBaseUrl,
  getSchoolApiEndpoints,
  getSelectedApiBaseUrl,
  type SchoolApiType,
} from "~/lib/config/api-base-url";
import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { appRoute, isProductionBuild } from "~/lib/config/features";
import {
  reportSilentFailure,
  reportSilentIssue,
} from "~/lib/utils/error-reporting";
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

/** A backend to ask, labelled for Sentry tags rather than by raw URL. */
interface CheckTarget {
  baseUrl: string;
  label: SchoolApiType | "selected" | "fallback";
}

/**
 * Which backend(s) the check should ask, and why.
 *
 * Production never falls back to `EXPO_PUBLIC_API_BASE_URL` — that value is
 * repurposed as a staging host, and a fresh install asking staging whether a
 * production build is current would trust a number that describes a
 * different app entirely. Dev/preview builds have no such split to honor and
 * keep using the single configured host, which is what makes the check
 * testable against a local or staging backend at all.
 *
 * Once a school is selected, there is exactly one backend to ask — same as
 * every other endpoint. Before that (a fresh install, or any screen before
 * login), production asks both `public` and `private` school servers, since
 * there is no way yet to know which one this install's school lives on.
 */
async function resolveCheckTargets(): Promise<CheckTarget[]> {
  if (!isProductionBuild) {
    const fallback = getFallbackApiBaseUrl();
    return fallback ? [{ baseUrl: fallback, label: "fallback" }] : [];
  }

  const selected = await getSelectedApiBaseUrl();
  if (selected) return [{ baseUrl: selected, label: "selected" }];

  try {
    return getSchoolApiEndpoints().map((endpoint) => ({
      baseUrl: endpoint.baseUrl,
      label: endpoint.type,
    }));
  } catch {
    // Unconfigured or misconfigured -- see getSchoolApiEndpoints. Nothing
    // safe to ask, so the check skips rather than guessing at a host.
    return [];
  }
}

/**
 * Fetches the build number from one backend.
 *
 * Deliberately plain `axios`, not the shared `axiosInstance`: that
 * instance's request interceptor unconditionally overwrites `baseURL` with
 * whatever `getApiBaseUrl()` currently resolves to, so it cannot be pointed
 * at an explicit alternate host — which is exactly what fanning out to two
 * school servers at once requires.
 */
async function fetchBuildFromHost(target: CheckTarget): Promise<number | null> {
  try {
    const { data } = await axios.get<AppVersionConfig>(
      `${target.baseUrl}/get-app-version`,
      {
        params: { app: appRoute, platform: Platform.OS },
        timeout: 10000,
        headers: { Accept: "application/json" },
      },
    );

    // Coerce rather than trust: a backend that answers with `"9"`, `null`,
    // or an error envelope must not be able to make the eventual comparison
    // evaluate as `NaN > 8` and silently disable the check.
    const build = Number(data?.build);
    return Number.isSafeInteger(build) && build > 0 ? build : null;
  } catch (error) {
    // 404 = nothing published to this backend yet -- expected (e.g. no iOS
    // release), not worth reporting. Anything else (5xx, a WAF challenge, a
    // genuine network error) fails open the same way, but is reported first
    // so a backend regression here doesn't go unnoticed purely because this
    // check has nothing user-facing to break.
    if (!isAxiosError(error) || error.response?.status !== 404) {
      await reportSilentFailure(error, {
        tags: { type: "app_version_check_failed", endpoint: target.label },
      });
    }
    return null;
  }
}

class AppVersionService {
  /**
   * Fetch the latest published build number.
   * Fails open (returns null) so a missing / erroring endpoint never blocks
   * the app.
   */
  static getLatestBuild = async (): Promise<AppVersionConfig | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      // Report the installed build so ForceUpdateModal never fires mid-demo.
      const installed = getInstalledBuildNumber();
      return installed === null ? null : { build: installed };
    }

    const targets = await resolveCheckTargets();
    if (targets.length === 0) return null;

    const results = await Promise.all(
      targets.map(async (target) => ({
        target,
        build: await fetchBuildFromHost(target),
      })),
    );

    const known = results.filter(
      (result): result is { target: CheckTarget; build: number } =>
        result.build !== null,
    );

    if (known.length === 0) return null;

    const maxBuild = Math.max(...known.map((result) => result.build));

    // The two school servers describe one external fact -- the newest build
    // live on the store listing -- so they can only disagree because one of
    // them is stale (a missed publish, a WAF block), never because they
    // legitimately hold different answers. Taking the max means a problem on
    // one deployment never disables the prompt for users who happen to be
    // asking the other; reporting the disagreement is what makes that
    // staleness visible instead of silent, which is the same failure this
    // whole feature exists to stop repeating.
    if (
      known.length > 1 &&
      !known.every((result) => result.build === maxBuild)
    ) {
      reportSilentIssue(
        `App-version deployments disagree: ${known
          .map((result) => `${result.target.label}=${result.build}`)
          .join(", ")}`,
        {
          tags: {
            type: "app_version_deployment_mismatch",
            app: appRoute,
            platform: Platform.OS,
          },
        },
      );
    }

    return { build: maxBuild };
  };
}

export default AppVersionService;
