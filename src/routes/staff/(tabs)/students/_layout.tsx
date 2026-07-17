import { Stack } from "expo-router";
import { useThemeStore } from "~/lib/stores/theme-store";
import { darkColors, lightColors } from "~/lib/colors";

export default function StudentsLayout() {
  const theme = useThemeStore((s) => s.theme);
  const palette = theme === "dark" ? darkColors : lightColors;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.muted },
        headerTintColor: palette.foreground,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.muted },
        headerTitleStyle: { fontFamily: "DMSans-SemiBold", fontSize: 17 },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="[studentId]"
        options={{ title: "", headerBackTitle: "Back" }}
      />
    </Stack>
  );
}
