import { ConfigContext, ExpoConfig } from "expo/config";
import { withGradleProperties } from "expo/config-plugins";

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
    sentryProject: string | undefined;
    sentryDsn: string | undefined;
  }
> = {
  staff: {
    bundleId: "com.cyfamod.staff",
    appName: "Cyfamod-SMS Staff",
    scheme: "cyfamod-staff",
    slug: "cyfamod-staff-app",
    projectId: "58789254-f87a-476b-954b-ca6e24e4a096",
    sentryProject: process.env.SENTRY_PROJECT_STAFF,
    sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN_STAFF,
  },
  student: {
    bundleId: "com.cyfamod.student",
    appName: "Cyfamod-SMS Student",
    scheme: "cyfamod-student",
    slug: "cyfamod-student-app",
    projectId: "3ca20a91-9a31-4ae2-b01a-b7a3eea54586",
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

export default ({ config }: ConfigContext): ExpoConfig =>
  withPreviewSingleArch({
    ...config,
    name: getAppName(),
    slug: SLUG,
    version: APP_VERSION,
    orientation: "portrait",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: getAppScheme(),
    icon: "./assets/icon.png",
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
    },
    android: {
      package: getUniqueIdentifier(),
      versionCode: APP_BUILD_NUMBER,
      // TODO: Replace with each app's real brand icon once available.
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#0B2A4A",
      },
    },
    web: {
      favicon: "./assets/favicon.png",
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
          },
          android: {
            minSdkVersion: 24,
            compileSdkVersion: 35,
            targetSdkVersion: 35,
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
          image: "./assets/splash-icon.png",
          backgroundColor: "#0B2A4A",
          resizeMode: "contain",
        },
      ],
      "expo-asset",
      ...sentryPlugin,
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      router: { root: `./src/routes/${ROUTE}` },
      appVariant: APP_VARIANT,
      route: ROUTE,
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
    },
    updates: { url: `https://u.expo.dev/${PROJECT_ID}` },
    runtimeVersion: {
      policy: "appVersion",
    },
    owner: EAS_OWNER,
  });
