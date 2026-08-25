import { useEffect, useState } from "react";
import {
  Linking,
  Modal,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";
import { useGetAppVersionConfig } from "~/features/app-version/hooks";
import { getInstalledBuildNumber } from "~/features/app-version/api";

// ─── Store URLs & name ──────────────────────────────────────────────────────
// Sourced from app.config.ts's per-route `extra.storeUrls`/`name`, so this
// stays a single shared component across both route trees.
const APP_STORE_URL =
  Constants.expoConfig?.extra?.storeUrls?.ios ??
  "https://apps.apple.com/app/id000000000";
const PLAY_STORE_URL =
  Constants.expoConfig?.extra?.storeUrls?.android ??
  "https://play.google.com/store/apps/details?id=com.example.app";

const APP_NAME = Constants.expoConfig?.name ?? "the app";

const STORAGE_KEY = "FORCE_UPDATE_DISMISS_COUNT";
const MAX_DISMISSALS = 3;

/**
 * ForceUpdateModal
 *
 * Checks the backend for the latest published build number and shows a
 * modal when the installed binary is behind it.
 *
 * Dismissal behaviour:
 *   - The user can tap "Later" up to 3 times across launches.
 *   - After 3 dismissals the modal becomes non-dismissable (force-update).
 *   - The dismiss count resets automatically once the user is on the
 *     latest build.
 *
 * Backend contract:
 *   GET /get-app-version?app=student&platform=android  →  { build: 9 }
 *
 * Build numbers, not version names: `app.config.ts` reads the version name
 * from `APP_VERSION`, which EAS never sets, so every EAS build reports
 * "1.0.0" while `autoIncrement: true` moves the build number on each
 * production build. Comparing names could therefore never detect an update.
 *
 * The check fails open (see features/app-version), so this modal simply
 * never appears until the endpoint is wired up.
 */
export function ForceUpdateModal() {
  const colors = useThemeColors();
  const { data: appVersionConfig, isLoading } = useGetAppVersionConfig();

  const installedBuild = getInstalledBuildNumber();
  const latestBuild = appVersionConfig?.build ?? null;

  // Both sides must be known to claim the user is behind. A null on either
  // side means "we could not tell" — an unreachable endpoint or a platform
  // that cannot report its own build number — and that must read as "no
  // update", never as a blocking modal the user has no way to satisfy.
  const needsUpdate =
    !isLoading &&
    installedBuild !== null &&
    latestBuild !== null &&
    latestBuild > installedBuild;

  const [visible, setVisible] = useState(false);
  const [canDismiss, setCanDismiss] = useState(true);

  useEffect(() => {
    if (isLoading) return;

    (async () => {
      try {
        if (!needsUpdate) {
          // Back on the latest version — reset the count so future updates
          // start with the full dismissal budget again.
          await AsyncStorage.setItem(STORAGE_KEY, "0");
          return;
        }

        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const count = raw ? parseInt(raw, 10) : 0;

        if (count >= MAX_DISMISSALS) {
          setCanDismiss(false);
        }
        setVisible(true);
      } catch {
        // Fail-open: show a dismissable modal even if storage is unavailable.
        if (needsUpdate) setVisible(true);
      }
    })();
  }, [needsUpdate, isLoading]);

  const handleDismiss = async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const count = raw ? parseInt(raw, 10) : 0;
      await AsyncStorage.setItem(STORAGE_KEY, String(count + 1));
    } catch {
      // Ignore storage write failures.
    }
    setVisible(false);
  };

  const handleUpdate = () => {
    const url = Platform.OS === "ios" ? APP_STORE_URL : PLAY_STORE_URL;
    Linking.openURL(url).catch(() => {});
  };

  if (!needsUpdate || !visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={canDismiss ? handleDismiss : undefined}
    >
      <View className="flex-1 items-center justify-center bg-black/60 px-6">
        <View className="w-full max-w-sm rounded-2xl border border-border bg-card p-7">
          {/* Icon */}
          <View className="mb-5 items-center">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Ionicons
                name="rocket-outline"
                size={32}
                color={colors.primary}
              />
            </View>
          </View>

          {/* Title */}
          <Text className="mb-2 text-center text-xl font-bold text-foreground">
            New Update Available
          </Text>

          {/* Body */}
          <Text className="mb-7 text-center text-sm leading-5 text-muted-foreground">
            A new version of {APP_NAME} is available on the{" "}
            {Platform.OS === "ios" ? "App Store" : "Play Store"}. Please update
            to enjoy the latest features and improvements.
          </Text>

          {/* Update Now */}
          <TouchableOpacity
            onPress={handleUpdate}
            activeOpacity={0.85}
            className="mb-3 w-full items-center rounded-xl bg-primary py-3.5"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              Update Now
            </Text>
          </TouchableOpacity>

          {/* Later (hidden once dismiss budget is exhausted) */}
          {canDismiss && (
            <TouchableOpacity
              onPress={handleDismiss}
              activeOpacity={0.7}
              className="w-full items-center rounded-xl border border-border py-3.5"
            >
              <Text className="text-sm font-semibold text-muted-foreground">
                Later
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}
