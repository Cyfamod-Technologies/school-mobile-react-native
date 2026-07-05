import { ConfigContext, ExpoConfig } from "expo/config";
import { withGradleProperties } from "expo/config-plugins";

const APP_VARIANT = process.env.APP_VARIANT ?? "production";
const IS_DEV = APP_VARIANT === "development";
const IS_PREVIEW = APP_VARIANT === "preview";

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
// root directory (src/<route>), bundle identifier, name, and scheme below.
export type AppRoute = "staff" | "student" | "parent";
const ROUTE = (process.env.EXPO_PUBLIC_ROUTE ?? "staff") as AppRoute;

// EAS project owner (org) for all 3 apps.
const EAS_OWNER = "cyfamod-technologies";

const ROUTE_CONFIG: Record<
  AppRoute,
  {
    bundleId: string;
    appName: string;
    scheme: string;
    slug: string;
    projectId: string;
  }
> = {
  staff: {
    bundleId: "com.cyfamod.staff",
    appName: "Cyfamod Staff",
    scheme: "cyfamod-staff",
    slug: "cyfamod-staff-app",
    projectId: "58789254-f87a-476b-954b-ca6e24e4a096",
  },
  student: {
    bundleId: "com.cyfamod.student",
    appName: "Cyfamod Student",
    scheme: "cyfamod-student",
    slug: "cyfamod-student-app",
    projectId: "3ca20a91-9a31-4ae2-b01a-b7a3eea54586",
  },
  parent: {
    bundleId: "com.cyfamod.parent",
    appName: "Cyfamod Parent",
    scheme: "cyfamod-parent",
    slug: "cyfamod-parent-app",
    projectId: "2dab6aa5-73bf-4cc8-af2d-5e6155604659",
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
} = ROUTE_CONFIG[ROUTE];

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
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    scheme: getAppScheme(),
    icon: "./assets/icon.png",
    ios: {
      supportsTablet: true,
      bundleIdentifier: getUniqueIdentifier(),
      infoPlist: {
        CFBundleDisplayName: getAppName(),
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: getUniqueIdentifier(),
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
            "Allow this app to let students choose a profile image from their photo library.",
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
      // TODO: Configure Sentry with your own org/project, then re-enable.
      // [
      //   "@sentry/react-native/expo",
      //   {
      //     url: "https://sentry.io/",
      //     project: "your-project",
      //     organization: "your-org",
      //     ...(IS_DEV ? { enableSourceMaps: false, upload: false } : {}),
      //   },
      // ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      router: { root: `./src/${ROUTE}` },
      appVariant: APP_VARIANT,
      route: ROUTE,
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
