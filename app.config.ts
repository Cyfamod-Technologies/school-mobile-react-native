import { ConfigContext, ExpoConfig } from "expo/config";

const APP_VARIANT = process.env.APP_VARIANT ?? "production";
const IS_DEV = APP_VARIANT === "development";
const IS_PREVIEW = APP_VARIANT === "preview";

// Which audience-specific app this build targets. Controls the Expo Router
// root directory (src/<route>), bundle identifier, name, and scheme below.
export type AppRoute = "staff" | "student" | "parent";
const ROUTE = (process.env.EXPO_PUBLIC_ROUTE ?? "staff") as AppRoute;

const ROUTE_CONFIG: Record<
  AppRoute,
  { bundleId: string; appName: string; scheme: string; slug: string }
> = {
  staff: {
    bundleId: "com.cyfamod.staff",
    appName: "Cyfamod Staff",
    scheme: "cyfamod-staff",
    slug: "cyfamod-staff",
  },
  student: {
    bundleId: "com.cyfamod.student",
    appName: "Cyfamod Student",
    scheme: "cyfamod-student",
    slug: "cyfamod-student",
  },
  parent: {
    bundleId: "com.cyfamod.parent",
    appName: "Cyfamod Parent",
    scheme: "cyfamod-parent",
    slug: "cyfamod-parent",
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

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: getAppName(),
  slug: SLUG,
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "light",
  newArchEnabled: true,
  scheme: getAppScheme(),
  ios: {
    supportsTablet: true,
    bundleIdentifier: getUniqueIdentifier(),
    infoPlist: {
      CFBundleDisplayName: getAppName(),
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    // TODO: add an adaptiveIcon once you have brand assets.
    package: getUniqueIdentifier(),
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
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
        backgroundColor: "#0F172A",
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
    // TODO: Add this route's EAS projectId after running `eas init` (once per route).
    // eas: { projectId: "" },
  },
  // TODO: Point updates.url at your own EAS project once configured.
  // updates: { url: "https://u.expo.dev/<your-project-id>" },
  runtimeVersion: {
    policy: "appVersion",
  },
  // TODO: Set your Expo account/organization owner.
  // owner: "your-expo-account",
});
