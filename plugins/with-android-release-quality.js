const {
  AndroidConfig,
  withAndroidManifest,
  withAppBuildGradle,
  withGradleProperties,
  withProjectBuildGradle,
} = require("expo/config-plugins");

// AGP 8.12+ supports optimized resource shrinking without an AGP 9 / Expo
// toolchain migration. Expo SDK 54's Gradle 8.14.3 satisfies AGP 8.13's minimum.
const ANDROID_GRADLE_PLUGIN_VERSION = "8.13.2";
const SCANNER_ACTIVITY =
  "com.google.mlkit.vision.codescanner.internal.GmsBarcodeScanningDelegateActivity";

/** @param {string} contents @returns {string} */
function optimizeAppGradle(contents) {
  const result = contents.replaceAll(
    "proguard-android.txt",
    "proguard-android-optimize.txt",
  );
  if (!result.includes("proguard-android-optimize.txt")) {
    throw new Error(
      "Android release quality: optimized ProGuard defaults were not found.",
    );
  }
  return result;
}

/** @param {string} contents @returns {string} */
function upgradeProjectGradle(contents) {
  const pattern =
    /classpath\(['"]com\.android\.tools\.build:gradle(?::[^'"]+)?['"]\)/g;
  if (!pattern.test(contents)) {
    throw new Error(
      "Android release quality: Android Gradle plugin classpath was not found.",
    );
  }
  return contents.replace(
    pattern,
    `classpath('com.android.tools.build:gradle:${ANDROID_GRADLE_PLUGIN_VERSION}')`,
  );
}

/** @param {import("@expo/config-plugins/build/android/Manifest").AndroidManifest} manifest */
function allowAdaptiveActivities(manifest) {
  manifest.manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";
  const application =
    AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  application.$["android:resizeableActivity"] = "true";
  const main = AndroidConfig.Manifest.getMainActivityOrThrow(manifest);
  delete main.$["android:screenOrientation"];
  main.$["android:resizeableActivity"] = "true";

  application.activity ??= [];
  let scanner = application.activity.find(
    (activity) => activity.$["android:name"] === SCANNER_ACTIVITY,
  );
  if (!scanner) {
    scanner = { $: { "android:name": SCANNER_ACTIVITY } };
    application.activity.push(scanner);
  }
  delete scanner.$["android:screenOrientation"];
  const removed = new Set(
    (scanner.$["tools:remove"] ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
  removed.add("android:screenOrientation");
  scanner.$["tools:remove"] = Array.from(removed).join(",");
  return manifest;
}

/** @type {import("expo/config-plugins").ConfigPlugin} */
const withAndroidReleaseQuality = function (config) {
  config = withAndroidManifest(config, (mod) => {
    mod.modResults = allowAdaptiveActivities(mod.modResults);
    return mod;
  });
  config = withProjectBuildGradle(config, (mod) => {
    mod.modResults.contents = upgradeProjectGradle(mod.modResults.contents);
    return mod;
  });
  config = withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = optimizeAppGradle(mod.modResults.contents);
    return mod;
  });
  return withGradleProperties(config, (mod) => {
    const properties = {
      "android.enableMinifyInReleaseBuilds": "true",
      "android.enableShrinkResourcesInReleaseBuilds": "true",
      "android.r8.optimizedResourceShrinking": "true",
    };
    mod.modResults = mod.modResults.filter(
      (entry) => !(entry.type === "property" && entry.key in properties),
    );
    for (const [key, value] of Object.entries(properties)) {
      mod.modResults.push({ type: "property", key, value });
    }
    return mod;
  });
};

module.exports = withAndroidReleaseQuality;
module.exports.allowAdaptiveActivities = allowAdaptiveActivities;
module.exports.optimizeAppGradle = optimizeAppGradle;
module.exports.upgradeProjectGradle = upgradeProjectGradle;
