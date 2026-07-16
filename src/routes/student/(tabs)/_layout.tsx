import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeStore } from "~/lib/stores/theme-store";
import { darkColors, lightColors } from "~/lib/colors";
import { ChildSwitcherHeader } from "~/components/child-switcher";
import { useParentChildren } from "~/features/student/hooks";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface TabConfig {
  name: string;
  title: string;
  icon: IoniconName;
  iconFocused: IoniconName;
}

const TABS: TabConfig[] = [
  {
    name: "index",
    title: "Dashboard",
    icon: "home-outline",
    iconFocused: "home",
  },
  {
    name: "results",
    title: "Results",
    icon: "document-text-outline",
    iconFocused: "document-text",
  },
  {
    name: "profile",
    title: "Profile",
    icon: "person-circle-outline",
    iconFocused: "person-circle",
  },
  {
    name: "assignment",
    title: "Assignment",
    icon: "library-outline",
    iconFocused: "library",
  },
  {
    name: "settings",
    title: "Settings",
    icon: "settings-outline",
    iconFocused: "settings",
  },
];

export default function TabLayout() {
  const theme = useThemeStore((s) => s.theme);
  const palette = theme === "dark" ? darkColors : lightColors;
  const insets = useSafeAreaInsets();
  const { children } = useParentChildren();
  const showChildSwitcher = children.length > 1;

  return (
    <Tabs
      screenOptions={{
        headerShown: showChildSwitcher,
        header: () => <ChildSwitcherHeader />,
        sceneStyle: { backgroundColor: palette.background },
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette["muted-foreground"],
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: "DMSans-Medium",
        },
        tabBarStyle: {
          position: "absolute",
          left: 20,
          right: 20,
          bottom: Math.max(insets.bottom, 12),
          height: 70,
          paddingTop: 10,
          paddingBottom: 10,
          borderTopWidth: 0,
          borderRadius: 28,
          backgroundColor: palette.card,
          shadowColor: "#0F172A",
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.1,
          shadowRadius: 24,
          elevation: 12,
        },
        tabBarItemStyle: {
          borderRadius: 22,
        },
      }}
    >
      {TABS.map(({ name, title, icon, iconFocused }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons
                name={focused ? iconFocused : icon}
                size={size ?? 22}
                color={color}
              />
            ),
          }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              if (name === "assignment") {
                navigation.navigate(name, { screen: "index" });
              } else {
                navigation.navigate(name);
              }
            },
          })}
        />
      ))}
    </Tabs>
  );
}
