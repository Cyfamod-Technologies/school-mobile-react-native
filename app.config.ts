import { existsSync } from "node:fs";
import { ConfigContext, ExpoConfig } from "expo/config";
import {
  withEntitlementsPlist,
  withGradleProperties,
} from "expo/config-plugins";

const APP_VARIANT = process.env.APP_VARIANT ?? "production";
const IS_DEV = APP_VARIANT === "development";
const IS_PREVIEW = APP_VARIANT === "preview";
const APP_VERSION = process.env.APP_VERSION ?? "1.0.0";
const APP_BUILD_NUMBER = Number.parseInt(
  process.env.APP_BUILD_NUMBER ?? "1",
  10,
);
const APP_BUILD_DATE = process.env.APP_BUILD_DATE ?? null;

if (!Number.isSafeInteger(APP_BUILD_NUMBER) || APP_BUILD_NUMBER < 1) {
  throw new Error(
    `Invalid APP_BUILD_NUMBER "${process.env.APP_BUILD_NUMBER}". Expected a positive integer.`,
  );
}

// Preview APKs are for internal sideload testing only, so we skip bundling
// every ABI's native libs and keep just the one testers' devices use.
// Production stays multi-arch since Play Store already serves per-device
// splits from the AAB.
const withPreviewSingleArch = (config: ExpoConfig): ExpoConfig =>
  IS_PREVIEW
    ? withGradleProperties(config, (mod) => {
        mod.modResults.push({
          type: "property",
          key: "reactNativeArchitectures",
          value: "arm64-v8a",
        });
        return mod;
      })
    : config;

// Which audience-specific app this build targets. Controls the Expo Router
// root directory (src/routes/<route>), bundle identifier, name, and scheme below.
export type AppRoute = "staff" | "student";
const ROUTE = (process.env.EXPO_PUBLIC_ROUTE ?? "staff") as AppRoute;

// EAS project owner (org) for both apps.
const EAS_OWNER = "cyfamod-technologies";
const BRAND_BACKGROUND_COLOR = "#0D1B3D";

// Sentry — staff and student report to separate Sentry projects so issues,
// alerts, and release health stay per-app. Same slug as the EAS org. The
// account is EU-hosted, but `SENTRY_AUTH_TOKEN` carries its own region URL, so
// sentry-cli routes to de.sentry.io on its own — overriding the URL here only
// makes it warn and ignore the value.
const SENTRY_ORG = process.env.SENTRY_ORG ?? "cyfamod-technologies";
const SENTRY_URL = process.env.SENTRY_URL ?? "https://sentry.io/";

const ROUTE_CONFIG: Record<
  AppRoute,
  {
    bundleId: string;
    appName: string;
    scheme: string;
    slug: string;
    projectId: string;
    brandColor: string;
    brandForegroundColor: string;
    icon: string;
    adaptiveIcon: string;
    splashIcon: string;
    favicon: string;
    sentryProject: string | undefined;
    sentryDsn: string | undefined;
  }
> = {
  staff: {
    bundleId: "com.cyfamod.staff",
    appName: "Cyfamod SMS Staff",
    scheme: "cyfamod-staff",
    slug: "cyfamod-staff-app",
    projectId: "58789254-f87a-476b-954b-ca6e24e4a096",
    brandColor: "#4C3FBF",
    brandForegroundColor: "#FFFFFF",
    icon: "./assets/brand/staff/app-icon-1024.png",
    adaptiveIcon: "./assets/brand/staff/adaptive-icon-foreground-1024.png",
    splashIcon: "./assets/brand/staff/splash-icon-1024.png",
    favicon: "./assets/brand/staff/icon-32.png",
    sentryProject: process.env.SENTRY_PROJECT_STAFF,
    sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN_STAFF,
  },
  student: {
    bundleId: "com.cyfamod.student",
    appName: "Cyfamod SMS Student",
    scheme: "cyfamod-student",
    slug: "cyfamod-student-app",
    projectId: "3ca20a91-9a31-4ae2-b01a-b7a3eea54586",
    brandColor: "#FF9D01",
    brandForegroundColor: BRAND_BACKGROUND_COLOR,
    icon: "./assets/brand/student/app-icon-1024.png",
    adaptiveIcon: "./assets/brand/student/adaptive-icon-foreground-1024.png",
    splashIcon: "./assets/brand/student/splash-icon-1024.png",
    favicon: "./assets/brand/student/icon-32.png",
    sentryProject: process.env.SENTRY_PROJECT_STUDENT,
    sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN_STUDENT,
  },
};

if (!(ROUTE in ROUTE_CONFIG)) {
  throw new Error(
    `Invalid EXPO_PUBLIC_ROUTE "${ROUTE}". Expected one of: ${Object.keys(ROUTE_CONFIG).join(", ")}`,
  );
}

const {
  bundleId: BUNDLE_ID,
  appName: BASE_APP_NAME,
  scheme: BASE_SCHEME,
  slug: SLUG,
  projectId: PROJECT_ID,
  brandColor: BRAND_COLOR,
  brandForegroundColor: BRAND_FOREGROUND_COLOR,
  icon: APP_ICON,
  adaptiveIcon: ADAPTIVE_ICON,
  splashIcon: SPLASH_ICON,
  favicon: FAVICON,
  sentryProject: SENTRY_PROJECT,
  sentryDsn: SENTRY_DSN,
} = ROUTE_CONFIG[ROUTE];

// Source maps only upload when the org/project slugs are present. Without the
// plugin the app still reports crashes, but every stack frame stays minified,
// so warn loudly on the builds that actually ship.
const SENTRY_UPLOAD_ENABLED = Boolean(SENTRY_ORG && SENTRY_PROJECT);

if (!IS_DEV && !SENTRY_UPLOAD_ENABLED) {
  console.warn(
    `[sentry] SENTRY_PROJECT_${ROUTE.toUpperCase()} not set — building ` +
      "without source map upload. Stack traces will be minified.",
  );
}

if (!IS_DEV && !SENTRY_DSN) {
  console.warn(
    `[sentry] EXPO_PUBLIC_SENTRY_DSN_${ROUTE.toUpperCase()} not set — ` +
      "this build will not report crashes.",
  );
}

const sentryPlugin: NonNullable<ExpoConfig["plugins"]> = SENTRY_UPLOAD_ENABLED
  ? [
      [
        "@sentry/react-native/expo",
        {
          url: SENTRY_URL,
          organization: SENTRY_ORG,
          project: SENTRY_PROJECT,
          // Dev builds change on every reload; uploading their maps just
          // burns build time and clutters the release list.
          ...(IS_DEV ? { enableSourceMaps: false, upload: false } : {}),
        },
      ],
    ]
  : [];

// Student-only: push notifications aren't part of the Staff app, and the
// Firebase project only registers apps for the Student package — pointing a
// Staff build at either config file would reference a bundle/package
// Firebase doesn't know about.
//
// Each platform is gated on its own config file existing, so iOS can be
// added (or fail to be added) without disturbing Android. A missing file is
// a warning, never an error: a build that can't do push still has to build.
//
// `GOOGLE_SERVICES_JSON` / `GOOGLE_SERVICE_INFO_PLIST` are how an EAS cloud
// build gets these files at all — both are gitignored (see docs/setup.md),
// so a clean EAS checkout has no local copy for the fallback path to find.
// EAS mounts a file-type env var by handing back the path to it at build
// time, so these env vars — when set — always win over the local path.
const GOOGLE_SERVICES_FILE =
  process.env.GOOGLE_SERVICES_JSON ?? "./google-services.json";
const GOOGLE_SERVICE_INFO_PLIST =
  process.env.GOOGLE_SERVICE_INFO_PLIST ?? "./GoogleService-Info.plist";

const ANDROID_FCM_ENABLED =
  ROUTE === "student" && existsSync(GOOGLE_SERVICES_FILE);
const IOS_FCM_ENABLED =
  ROUTE === "student" && existsSync(GOOGLE_SERVICE_INFO_PLIST);
const FCM_ENABLED = ANDROID_FCM_ENABLED || IOS_FCM_ENABLED;

if (ROUTE === "student" && !ANDROID_FCM_ENABLED) {
  console.warn(
    `[fcm] ${GOOGLE_SERVICES_FILE} not found — building without Android push ` +
      "notifications. Locally: get it from Firebase console → Project " +
      "settings → your Android app, and place it at the repo root. In " +
      "EAS: set the GOOGLE_SERVICES_JSON file-type env var — see docs/setup.md.",
  );
}

if (ROUTE === "student" && !IOS_FCM_ENABLED) {
  console.warn(
    `[fcm] ${GOOGLE_SERVICE_INFO_PLIST} not found — building without iOS push ` +
      "notifications. Locally: get it from Firebase console → Project " +
      "settings → your iOS app, and place it at the repo root. In EAS: set " +
      "the GOOGLE_SERVICE_INFO_PLIST file-type env var — see docs/setup.md.",
  );
}

const notificationsPlugin: NonNullable<ExpoConfig["plugins"]> = FCM_ENABLED
  ? [
      [
        "expo-notifications",
        {
          // No dedicated monochrome notification icon exists yet — Android
          // falls back to the app icon un-tinted, which reads worse than a
          // proper small-status-bar icon but is not incorrect. Revisit once
          // a 24dp white-on-transparent asset exists.
          //
          // `mode` writes the `aps-environment` entitlement. It defaults to
          // `"development"` in the plugin, which is the sandbox APNs
          // environment — a production/TestFlight build carrying it gets
          // every push dropped silently by Apple, with no error anywhere.
          // Tied to the build variant rather than hardcoded so a dev build
          // still lands in the sandbox where its tokens actually resolve.
          mode: IS_DEV ? "development" : "production",
        },
      ],
    ]
  : [];

// iOS delivery goes through Firebase, not straight to APNs: the backend's
// `FcmClient` posts to FCM v1 and only accepts an FCM registration token in
// `message.token`. `expo-notifications`' own `getDevicePushTokenAsync()`
// returns a raw *APNs* token on iOS, which that endpoint rejects — so the
// Firebase iOS SDK has to be in the build to mint an FCM token that
// Firebase can map back to APNs on delivery. Android needs none of this:
// its `getDevicePushTokenAsync()` is already an FCM token.
//
// Android-only builds deliberately don't pull the plugin in, so nothing
// about the existing Android pipeline changes shape.
const firebasePlugin: NonNullable<ExpoConfig["plugins"]> = IOS_FCM_ENABLED
  ? ["@react-native-firebase/app"]
  : [];

// `expo-notifications` is installed for the Student app, and `expo prebuild`
// auto-applies its config plugin to every iOS project that has the package,
// whether or not it is listed in `plugins`. With no options it writes
// `aps-environment: development`, so a Staff build ends up requiring the Push
// Notifications capability. Staff's provisioning profile has none (push is a
// Student feature), and the archive fails with "Provisioning profile ...
// doesn't include the Push Notifications capability". Any build that isn't
// wiring up iOS push strips the entitlement again.
const withoutUnusedPushEntitlement = (config: ExpoConfig): ExpoConfig =>
  IOS_FCM_ENABLED
    ? config
    : withEntitlementsPlist(config, (cfg) => {
        delete cfg.modResults["aps-environment"];
        return cfg;
      });

const getUniqueIdentifier = () => {
  if (IS_DEV) return `${BUNDLE_ID}.dev`;
  if (IS_PREVIEW) return `${BUNDLE_ID}.preview`;
  return BUNDLE_ID;
};

const getAppName = () => {
  if (IS_DEV) return `${BASE_APP_NAME} (Dev)`;
  if (IS_PREVIEW) return `${BASE_APP_NAME} (Preview)`;
  return BASE_APP_NAME;
};

const getAppScheme = () => {
  if (IS_DEV) return `${BASE_SCHEME}-dev`;
  if (IS_PREVIEW) return `${BASE_SCHEME}-preview`;
  return BASE_SCHEME;
};

const buildConfig = ({ config }: ConfigContext): ExpoConfig =>
  withPreviewSingleArch({
    ...config,
    name: getAppName(),
    slug: SLUG,
    version: APP_VERSION,
    // Android activity orientation is configured by the release-quality plugin.
    orientation: "portrait",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: getAppScheme(),
    icon: APP_ICON,
    ios: {
      supportsTablet: true,
      bundleIdentifier: getUniqueIdentifier(),
      buildNumber: String(APP_BUILD_NUMBER),
      infoPlist: {
        CFBundleDisplayName: getAppName(),
        ITSAppUsesNonExemptEncryption: false,
        // iOS has no shared "Downloads" folder a third-party app can write
        // into — these two flags are what expose the app's own Documents
        // folder under Files → On My iPhone, so a silently-saved result PDF
        // (see saveToDeviceSilently in features/student/api.ts) is actually
        // findable afterward instead of being invisible inside the sandbox.
        UIFileSharingEnabled: true,
        LSSupportsOpeningDocumentsInPlace: true,
      },
      ...(IOS_FCM_ENABLED
        ? { googleServicesFile: GOOGLE_SERVICE_INFO_PLIST }
        : {}),
    },
    android: {
      package: getUniqueIdentifier(),
      versionCode: APP_BUILD_NUMBER,
      adaptiveIcon: {
        foregroundImage: ADAPTIVE_ICON,
        backgroundColor: BRAND_BACKGROUND_COLOR,
      },
      ...(FCM_ENABLED ? { googleServicesFile: GOOGLE_SERVICES_FILE } : {}),
    },
    web: {
      favicon: FAVICON,
    },
    plugins: [
      "expo-router",
      "expo-secure-store",
      [
        "expo-image-picker",
        {
          photosPermission:
            "Allow this app to choose images from your photo library.",
        },
      ],
      [
        "expo-build-properties",
        {
          ios: {
            deploymentTarget: "16.0",
            newArchEnabled: true,
            // The Firebase iOS SDK ships as static frameworks and its pods
            // don't build under the default dynamic-framework linkage —
            // this is the linkage `@react-native-firebase/app` documents
            // for Expo projects. Applied only when the iOS Firebase config
            // is actually present, so an Android-only build keeps the
            // stock CocoaPods setup rather than inheriting a constraint it
            // has no use for.
            ...(IOS_FCM_ENABLED
              ? {
                  useFrameworks: "static" as const,
                  // Built as static *libraries* rather than framework
                  // modules. As framework modules, Xcode 26 cannot import
                  // React-Core's headers into them ("include of non-modular
                  // header inside framework module 'RNFBApp...'"), which
                  // fails the archive. This is the setting the React Native
                  // Firebase Expo docs give for static frameworks.
                  forceStaticLinking: ["RNFBApp", "RNFBMessaging"],
                }
              : {}),
          },
          android: {
            minSdkVersion: 24,
            compileSdkVersion: 36,
            targetSdkVersion: 36,
            newArchEnabled: true,
            // Off by default in the Expo/RN template — R8 shrinks + obfuscates
            // the ~45MB of unshrunk dex, resource shrinking drops unused
            // Android resources. Requires a real release build to confirm
            // nothing needs an extra proguard-rules.pro entry.
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
          },
        },
      ],
      [
        "expo-splash-screen",
        {
          image: SPLASH_ICON,
          backgroundColor: BRAND_BACKGROUND_COLOR,
          resizeMode: "contain",
        },
      ],
      "expo-asset",
      ...sentryPlugin,
      ...firebasePlugin,
      ...notificationsPlugin,
      "./plugins/with-android-release-quality",
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      router: { root: `./src/routes/${ROUTE}` },
      appVariant: APP_VARIANT,
      route: ROUTE,
      brand: {
        primary: BRAND_COLOR,
        primaryForeground: BRAND_FOREGROUND_COLOR,
        background: BRAND_BACKGROUND_COLOR,
      },
      // Resolved here rather than read from process.env in the app so the
      // per-route project selection lives in one place.
      sentryDsn: SENTRY_DSN,
      build: {
        version: APP_VERSION,
        number: APP_BUILD_NUMBER,
        date: APP_BUILD_DATE,
      },
      storeUrls: {
        // TODO: Replace with real store links once each app is published.
        ios: "https://apps.apple.com/app/id000000000",
        android: `https://play.google.com/store/apps/details?id=${BUNDLE_ID}`,
      },
      eas: { projectId: PROJECT_ID },
      // Whether *this binary* was built with the Firebase config each
      // platform needs to obtain a push token at all. Resolved here because
      // it is a build-time fact the bundle cannot otherwise see: the app
      // can check permission and hardware at runtime, but not whether a
      // `google-services.json` was present on the machine that built it.
      //
      // Read by `src/lib/config/features.ts`. Without it, a Student build
      // shipped without one of these files would show the student a
      // "Turn on push notifications" button that spends the OS permission
      // prompt and then can never fetch a token.
      push: { android: ANDROID_FCM_ENABLED, ios: IOS_FCM_ENABLED },
    },
    updates: { url: `https://u.expo.dev/${PROJECT_ID}` },
    runtimeVersion: {
      policy: "appVersion",
    },
    owner: EAS_OWNER,
  });

export default (context: ConfigContext): ExpoConfig =>
  withoutUnusedPushEntitlement(buildConfig(context));
