import { Modal, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";
import { useUnauthorizedStore } from "~/hooks/use-unauthorized-store";
import { useLogout } from "~/features/auth/hooks";

/**
 * Shown when an authenticated request comes back 401 for a reason other than
 * an expired/blacklisted token (see the axiosPrivate response interceptor in
 * src/lib/config/axios.ts) — e.g. the signed-in role isn't permitted to
 * access that resource. Not dismissable: the session is no longer trustworthy,
 * so the only way out is to log out and sign in again.
 */
export function UnauthorizedModal() {
  const colors = useThemeColors();
  const visible = useUnauthorizedStore((s) => s.visible);
  const hide = useUnauthorizedStore((s) => s.hide);
  const logoutMutation = useLogout();

  if (!visible) return null;

  const handleLogout = () => {
    hide();
    logoutMutation.mutate();
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/60 px-6">
        <View className="w-full max-w-sm rounded-2xl border border-border bg-card p-7">
          <View className="mb-5 items-center">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Ionicons
                name="lock-closed-outline"
                size={32}
                color={colors.primary}
              />
            </View>
          </View>

          <Text className="mb-2 text-center text-xl font-bold text-foreground">
            Access Denied
          </Text>

          <Text className="mb-7 text-center text-sm leading-5 text-muted-foreground">
            Your session is no longer valid for this account. Please log out
            and sign in again.
          </Text>

          <TouchableOpacity
            onPress={handleLogout}
            activeOpacity={0.85}
            disabled={logoutMutation.isPending}
            className="w-full items-center rounded-xl bg-primary py-3.5"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              {logoutMutation.isPending ? "Logging out…" : "Logout"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
