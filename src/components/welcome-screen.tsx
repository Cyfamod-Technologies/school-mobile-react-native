import { useEffect } from "react";
import { ActivityIndicator, StatusBar, Text, View } from "react-native";
import { router } from "expo-router";
import { AuthShell } from "~/components/auth-shell";
import { Logo } from "~/components/logo";
import { Button } from "~/components/ui/button";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useThemeColors } from "~/lib/colors";

export function WelcomeScreen({ description }: { description: string }) {
  const status = useAuthStore((state) => state.hydrationStatus);
  const token = useAuthStore((state) => state.token);
  const colors = useThemeColors();
  const restoring = status === "loading";

  useEffect(() => {
    if (status === "ready" && token) router.replace("/(tabs)");
  }, [status, token]);

  return (
    <AuthShell card={false} scroll={false}>
      <StatusBar barStyle="light-content" />
      <View className="flex-1 items-center justify-center">
        <Logo size="xl" reversed />
      </View>
      {/* Keep navigation in normal layout and visible without a UI-thread
          animation. Storage errors and timeouts must still allow sign-in. */}
      <View className="gap-6 pb-6">
        <View className="items-center gap-2">
          <Text className="text-center text-3xl font-bold text-card">
            Welcome
          </Text>
          <Text className="text-center text-sm leading-relaxed text-white">
            {description}
          </Text>
        </View>
        {restoring ? (
          <View className="flex-row items-center justify-center gap-2">
            <ActivityIndicator color={colors["secondary-foreground"]} />
            <Text
              className="text-sm text-white"
              accessibilityLiveRegion="polite"
            >
              Restoring your session…
            </Text>
          </View>
        ) : status === "error" ? (
          <Text
            className="text-center text-sm text-white"
            accessibilityLiveRegion="polite"
          >
            We couldn’t restore your saved session. Please sign in to continue.
          </Text>
        ) : null}
        <Button
          size="lg"
          className="bg-card"
          textClassName="text-secondary"
          disabled={restoring}
          onPress={() => router.replace("/(auth)/login")}
        >
          Get started
        </Button>
      </View>
    </AuthShell>
  );
}
