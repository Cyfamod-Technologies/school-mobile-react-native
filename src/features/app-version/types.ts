/**
 * The latest build published to the store, for *this* app on *this* platform.
 *
 * A build number rather than a version name, because the version name can
 * never signal an update: `app.config.ts` derives it from `APP_VERSION`,
 * which EAS does not set, so every EAS build reports `1.0.0`. The build
 * number is the identifier EAS *does* move — `autoIncrement: true` bumps the
 * Android `versionCode` and the iOS `buildNumber` on every production build.
 *
 * Staff/Student and iOS/Android each carry their own sequence, so the
 * request identifies which of the four it is asking about.
 *
 * Contract: `GET /get-app-version?app=student&platform=android` → `{ build: 9 }`
 */
export interface AppVersionConfig {
  build: number;
}
