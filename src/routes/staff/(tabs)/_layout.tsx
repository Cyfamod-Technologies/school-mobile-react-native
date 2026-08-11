import { useRef, useState } from "react";
import { Platform } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeStore } from "~/lib/stores/theme-store";
import { useProfileEditStore } from "~/lib/stores/profile-edit-store";
import { useInvalidateDashboardOnSessionChange } from "~/features/staff/hooks";
import { darkColors, lightColors } from "~/lib/colors";
import { AlertModal } from "~/components/ui/alert-modal";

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
    name: "students",
    title: "Students",
    icon: "people-outline",
    iconFocused: "people",
  },
  // Assignments tab is swapped out for Bio data — the assignment feature
  // and routes are left in place, just unreached from the tab bar for now.
  // {
  //   name: "assignment",
  //   title: "Assignments",
  //   icon: "library-outline",
  //   iconFocused: "library",
  // },
  {
    name: "profile",
    title: "Profile",
    icon: "person-outline",
    iconFocused: "person",
  },
];

export default function TabLayout() {
  const theme = useThemeStore((s) => s.theme);
  const palette = theme === "dark" ? darkColors : lightColors;
  const insets = useSafeAreaInsets();

  useInvalidateDashboardOnSessionChange();

  const hasUnsavedChanges = useProfileEditStore((s) => s.hasUnsavedChanges);
  const requestDiscard = useProfileEditStore((s) => s.requestDiscard);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const pendingNavigation = useRef<(() => void) | null>(null);

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          // The tab bar is absolutely positioned, so on Android it would float
          // on top of the keyboard instead of being pushed out of the way.
          tabBarHideOnKeyboard: true,
          sceneStyle: { backgroundColor: palette.background },
          tabBarActiveTintColor: palette.primary,
          tabBarInactiveTintColor: palette["muted-foreground"],
          tabBarLabelStyle: {
            fontSize: 11,
            fontFamily: "DMSans-Medium",
          },
          tabBarStyle: {
            position: "absolute",
            marginHorizontal: 22,
            bottom: Math.max(insets.bottom, 12),
            height: 70,
            paddingTop: 10,
            paddingBottom: 10,
            borderTopWidth: 0,
            borderRadius: 28,
            backgroundColor: palette.card,
            ...Platform.select({
              ios: {
                shadowColor: "#0F172A",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.1,
                shadowRadius: 24,
              },
              android: {
                elevation: 4,
              },
            }),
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

                const navigateToTab = () => {
                  if (name === "index") {
                    navigation.navigate("index");
                  } else {
                    navigation.navigate(name, { screen: "index" });
                  }
                };

                const state = navigation.getState();
                const currentRouteName = state?.routes[state.index]?.name;

                if (currentRouteName === "profile" && hasUnsavedChanges) {
                  pendingNavigation.current = navigateToTab;
                  setShowDiscardModal(true);
                  return;
                }

                navigateToTab();
              },
            })}
          />
        ))}

        <Tabs.Screen name="assignment" options={{ href: null }} />
        {/* Attendance is reached from the dashboard's quick actions, not the
            tab bar: it's class-teacher-only, and a tab that vanishes for most
            staff reads as a broken app. */}
        <Tabs.Screen name="attendance" options={{ href: null }} />
      </Tabs>

      <AlertModal
        visible={showDiscardModal}
        icon="warning-outline"
        title="Discard changes?"
        description="You have unsaved changes. Leaving now will discard them."
        actionLabel="Discard"
        onAction={() => {
          requestDiscard();
          setShowDiscardModal(false);
          pendingNavigation.current?.();
          pendingNavigation.current = null;
        }}
        secondaryLabel="Keep editing"
        onSecondary={() => {
          setShowDiscardModal(false);
          pendingNavigation.current = null;
        }}
      />
    </>
  );
}
