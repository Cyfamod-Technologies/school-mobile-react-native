import { Redirect, Stack, usePathname } from "expo-router";
import { useThemeStore } from "~/lib/stores/theme-store";
import { darkColors, lightColors } from "~/lib/colors";
import { BackButton } from "~/components/back-button";
import { isAssignmentsEnabled } from "~/lib/config/features";

export default function AssignmentLayout() {
  const theme = useThemeStore((state) => state.theme);
  const palette = theme === "dark" ? darkColors : lightColors;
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
        headerStyle: { backgroundColor: palette.muted },
        headerTintColor: palette.foreground,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.muted },
        headerTitleStyle: { fontFamily: "DMSans-Medium", fontSize: 17 },
        headerBackVisible: false,
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="create" options={{ title: "Create assignment" }} />
      <Stack.Screen
        name="[assignmentId]/index"
        options={{ title: "Assignment" }}
      />
      <Stack.Screen
        name="[assignmentId]/edit"
        options={{ title: "Edit assignment" }}
      />
      <Stack.Screen
        name="[assignmentId]/submissions/index"
        options={{ title: "Submissions" }}
      />
      <Stack.Screen
        name="[assignmentId]/submissions/[submissionId]"
        options={{ title: "Student submission" }}
      />
    </Stack>
  );
}
