# Android Play Console review — 2026-12-17

The pasted recommendations refer to Student release **1.6.0**, not a rebuilt artifact from this source tree. A new native build must be uploaded and analyzed by Play; an OTA JavaScript update cannot change Android manifests, AGP, or R8.

## Changes prepared

The durable fix is `plugins/with-android-release-quality.js`, registered in `app.config.ts`. Both local Android scripts and EAS prebuild use this plugin. Editing ignored `android/` files would be lost when `scripts/build-android.mjs` runs `expo prebuild --clean`.

| Finding                               | Prepared change                                                                                                                                                                                  | Verification                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| MainActivity portrait restriction     | Remove `android:screenOrientation` from MainActivity and explicitly allow resizing in the Android prebuild plugin. The shared portrait setting continues to apply to iOS. | Student prebuild inspected; device rotation and split-screen QA pending.              |
| ML Kit scanner portrait restriction   | Add a manifest merger override removing the library's orientation attribute, retaining the scanner activity. The scanner dependency is included by `expo-dev-launcher`.                          | App manifest override inspected; merged release manifest check pending.               |
| R8 optimization disabled              | Use `proguard-android-optimize.txt`; keep release minification and resource shrinking enabled.                                                                                                   | Generated app Gradle configuration inspected; native release validation pending.      |
| Optimized resource shrinking disabled | Pin AGP 8.13.2 and set `android.r8.optimizedResourceShrinking=true`. Expo SDK 54 generates Gradle 8.14.3, satisfying AGP 8.13's Gradle 8.13 / JDK 17 minimum.                                    | Generated root Gradle and properties inspected; native dependency resolution pending. |

Google documents optimized resource shrinking on AGP 8.12/8.13 using this explicit flag. AGP 9 enables it automatically. The general recommendation to upgrade to AGP 9 is **not** claimed as resolved: moving Expo SDK 54 / React Native 0.81 to an AGP 9 toolchain needs separate compatibility work. Revisit this Expo-54-specific plugin when upgrading Expo; do not blindly retain its AGP pin in a newer SDK.

## Dependency findings that are not fixed by changing screen images

### Deprecated edge-to-edge APIs

The installed React Native 0.81 implementation still contains calls to `window.statusBarColor` in `StatusBarModule.kt` and system-bar handling in `WindowUtil.kt`. App screens only set status-bar icon style; they do not set status/navigation bar colors. Changing those JavaScript screens will not remove the native bytecode references Play lists.

Do not remove compatibility code directly from `node_modules`, disable edge-to-edge, or suppress the warning and claim a fix. Validate a compatible Expo/React Native upgrade against a rebuilt AAB and Play's report. The obfuscated `W8.b.b` and `b8.f.j` also require the original release mapping before assigning them to a library.

### Bitmap decoding

A source audit found these dependency implementations:

- `expo-notifications/android/src/main/java/expo/modules/notifications/notifications/presentation/builders/DownloadImage.kt`: network input stream followed by `BitmapFactory.decodeStream` for notification images.
- `expo-updates/android/src/main/java/expo/modules/updates/reloadscreen/ReloadScreenView.kt`: direct network/bitmap loading for reload-screen images.

No equivalent manual bitmap download/decode exists in application `src/` or the application's Android native source. React Native screen images already use Fresco; Expo's image-loader dependency uses Glide. Replacing every screen image with another library would not fix the native code above.

The exact source of Play's **1.6.0** symbol `W9.c$b$a.t` remains unconfirmed without that build's `mapping.txt`. Retain/download the mapping for that exact release and retrace the symbol before choosing an SDK upgrade or a maintained native patch. Do not use a different build's mapping as proof.

## Release validation

Pending local checks and native verification. Physical-device checks must cover Android 15 and 16, phone/tablet/foldable landscape, split screen, safe-area insets, keyboard, modals, PDF viewing, authentication, notifications and their images. Release optimization can expose missing keep rules, so a JS export alone does not validate R8.

## Sources

- [Android: enable app optimization and optimized resource shrinking](https://developer.android.com/topic/performance/app-optimization/enable-app-optimization)
- [Android Gradle Plugin 8.13 compatibility](https://developer.android.com/build/releases/agp-8-13-0-release-notes)
- [Android 16 large-screen compatibility behavior](https://developer.android.com/guide/practices/device-compatibility-mode)
- [Expo SDK 54 edge-to-edge guidance](https://expo.dev/blog/edge-to-edge-display-now-streamlined-for-android)
