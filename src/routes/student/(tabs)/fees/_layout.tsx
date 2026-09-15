import { Stack } from "expo-router";
import { useThemeColors } from "~/lib/colors";

export default function FeesLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: "DMSans-Bold" },
        contentStyle: { backgroundColor: colors.muted },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="history" options={{ headerShown: false }} />
      <Stack.Screen name="payments" options={{ headerShown: false }} />
      <Stack.Screen name="submit" options={{ headerShown: false }} />
      <Stack.Screen name="payment-info" options={{ headerShown: false }} />
    </Stack>
  );
}
