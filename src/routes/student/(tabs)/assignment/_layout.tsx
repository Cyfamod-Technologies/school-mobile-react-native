import { Stack } from "expo-router";
import { BackButton } from "~/components/back-button";
import { useThemeColors } from "~/lib/colors";

export default function AssignmentLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerBackVisible: false,
        headerLeft: () => <BackButton />,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: "DMSans-Bold" },
        contentStyle: { backgroundColor: colors.muted },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="[assignmentId]/index"
        options={{ title: "Assignment details" }}
      />
      <Stack.Screen
        name="[assignmentId]/submit"
        options={{ title: "Submit assignment" }}
      />
    </Stack>
  );
}
