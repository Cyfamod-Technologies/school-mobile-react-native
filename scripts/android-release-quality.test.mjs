import assert from "node:assert/strict";
import test from "node:test";
import releaseQuality from "../plugins/with-android-release-quality.js";

const { allowAdaptiveActivities, optimizeAppGradle, upgradeProjectGradle } =
  releaseQuality;

test("removes both reported orientation locks without losing activity settings", () => {
  const manifest = {
    manifest: {
      $: {},
      application: [
        {
          $: { "android:name": ".MainApplication" },
          activity: [
            {
              $: {
                "android:name": ".MainActivity",
                "android:screenOrientation": "portrait",
                "android:exported": "true",
              },
              "intent-filter": [
                {
                  action: [
                    { $: { "android:name": "android.intent.action.MAIN" } },
                  ],
                  category: [
                    {
                      $: { "android:name": "android.intent.category.LAUNCHER" },
                    },
                  ],
                },
              ],
            },
            {
              $: {
                "android:name":
                  "com.google.mlkit.vision.codescanner.internal.GmsBarcodeScanningDelegateActivity",
                "android:screenOrientation": "PORTRAIT",
                "tools:remove": "android:maxAspectRatio",
              },
            },
          ],
        },
      ],
    },
  };
  const result = allowAdaptiveActivities(manifest);
  const app = result.manifest.application[0];
  assert.equal(app.$["android:resizeableActivity"], "true");
  assert.equal(app.activity[0].$["android:screenOrientation"], undefined);
  assert.equal(app.activity[0].$["android:exported"], "true");
  assert.equal(
    app.activity[1].$["tools:remove"],
    "android:maxAspectRatio,android:screenOrientation",
  );
  assert.deepEqual(allowAdaptiveActivities(structuredClone(result)), result);
});

test("enables optimization with an idempotent prebuild transform", () => {
  const app =
    'proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"';
  const optimized = optimizeAppGradle(app);
  assert.match(optimized, /proguard-android-optimize\.txt/);
  assert.equal(optimizeAppGradle(optimized), optimized);
  assert.throws(() => optimizeAppGradle("changed template"));
  const project = "classpath('com.android.tools.build:gradle')";
  const pinned = upgradeProjectGradle(project);
  assert.match(pinned, /gradle:8\.13\.2/);
  assert.equal(upgradeProjectGradle(pinned), pinned);
});
