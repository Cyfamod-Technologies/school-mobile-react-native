import type { ComponentProps } from "react";
import { Tabs } from "expo-router";
import { darkColors } from "~/lib/colors";

type ThemePalette = Record<keyof typeof darkColors, string>;
type TabsScreenOptions = NonNullable<
  ComponentProps<typeof Tabs>["screenOptions"]
>;

export function createTabScreenOptions(
  palette: ThemePalette,
): TabsScreenOptions {
  return {
    headerShown: false,
    sceneStyle: { backgroundColor: palette.background },
    tabBarStyle: {
      backgroundColor: palette.background,
      borderTopColor: palette.border,
      borderTopWidth: 1,
    },
    tabBarActiveTintColor: palette.primary,
    tabBarInactiveTintColor: palette["muted-foreground"],
    tabBarLabelStyle: {
      fontSize: 11,
      fontFamily: "DMSans-Medium",
    },
  };
}
