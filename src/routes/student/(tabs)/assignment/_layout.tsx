import { Redirect, Stack, usePathname } from "expo-router";
import { BackButton } from "~/components/back-button";
import { useThemeColors } from "~/lib/colors";
import { isAssignmentsEnabled } from "~/lib/config/features";

export default function AssignmentLayout() {
  const colors = useThemeColors();
  const pathname = usePathname();

  if (!isAssignmentsEnabled && pathname.replace(/\/+$/, "") !== "/assignment") {
    return (
      <Redirect
        href={"/assignment" as Parameters<typeof Redirect>[0]["href"]}
      />
    );
  }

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
