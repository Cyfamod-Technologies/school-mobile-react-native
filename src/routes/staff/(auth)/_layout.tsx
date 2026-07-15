import { Stack } from "expo-router";
import { useThemeColors } from "~/lib/colors";

export default function AuthLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.authBackground },
        animation: "slide_from_right",
      }}
    />
  );
}
