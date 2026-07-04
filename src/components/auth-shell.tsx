import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Screen } from "~/components/screen";
import { useThemeColors } from "~/lib/colors";
import { cn } from "~/lib/utils/helpers";

interface AuthShellProps {
  children: ReactNode;
  /** Render children directly on the gradient (no white card). Used by the
   * splash/landing screen, which has no form to contain. */
  card?: boolean;
  /** Set to false for screens that need precise full-height layout (e.g. the
   * splash screen's absolutely-positioned bottom content) rather than a
   * scrolling form. Defaults to true. */
  scroll?: boolean;
  className?: string;
}

/**
 * Shared shell for every auth screen (login, forgot-password,
 * reset-password) across all 3 apps: a full-bleed purple gradient with a
 * centered white rounded card. `card={false}` skips the card for screens
 * that sit directly on the gradient (e.g. the splash screen).
 */
export function AuthShell({
  children,
  card = true,
  scroll = true,
  className,
}: AuthShellProps) {
  const colors = useThemeColors();

  return (
    <LinearGradient
      colors={[colors.authGradientStart, colors.authGradientEnd]}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Screen
          variant="detail"
          padded={false}
          scroll={scroll}
          className="bg-transparent px-6"
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
        >
          <View
            className={cn(
              card && "gap-8 rounded-3xl bg-card p-6 shadow-lg",
              !card && "flex-1 gap-8",
              className,
            )}
          >
            {children}
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
