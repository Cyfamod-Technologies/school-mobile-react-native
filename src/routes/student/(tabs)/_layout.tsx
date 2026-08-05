import { useRef, useState } from "react";
import { Platform } from "react-native";
import { router, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useThemeStore } from "~/lib/stores/theme-store";
import { useProfileEditStore } from "~/lib/stores/profile-edit-store";
import { darkColors, lightColors } from "~/lib/colors";
import { ChildSwitcherHeader } from "~/components/child-switcher";
import { AlertModal } from "~/components/ui/alert-modal";
import {
  useGetStudentDashboard,
  useParentChildren,
} from "~/features/student/hooks";
import { isBiodataComplete } from "~/features/student/utils";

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
    name: "result-pins",
    title: "Result PINs",
    icon: "key-outline",
    iconFocused: "key",
  },
  // Assignments tab is swapped out for Bio data — the assignment feature
  // and routes are left in place, just unreached from the tab bar for now.
  // { name: "assignment", title: "Assignment", icon: "library-outline", iconFocused: "library" },
  {
    name: "profile",
    title: "Bio data",
    icon: "person-outline",
    iconFocused: "person",
  },
];

export default function TabLayout() {
  const theme = useThemeStore((s) => s.theme);
  const palette = theme === "dark" ? darkColors : lightColors;
  const insets = useSafeAreaInsets();
  const { children } = useParentChildren();
  const showChildSwitcher = children.length > 1;

  const { data: dashboard } = useGetStudentDashboard();
  // `GET /student/result-pins` resolves the student from the token and has no
  // child-scoped variant, so a parent would only ever see an empty tab.
  const role = useAuthStore((s) => s.role);
  const showResultPins = role === "student";
  const visibleTabs = TABS.filter(
    (tab) => tab.name !== "result-pins" || showResultPins,
  );
  const hasUnsavedChanges = useProfileEditStore((s) => s.hasUnsavedChanges);
  const requestDiscard = useProfileEditStore((s) => s.requestDiscard);

  const [showBiodataModal, setShowBiodataModal] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const pendingNavigation = useRef<(() => void) | null>(null);

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: showChildSwitcher,
          header: () => <ChildSwitcherHeader />,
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
        {visibleTabs.map(({ name, title, icon, iconFocused }) => (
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
                  if (name === "assignment") {
                    navigation.navigate(name, { screen: "index" });
                  } else if (
                    name === "results" &&
                    dashboard &&
                    !isBiodataComplete(dashboard.profile)
                  ) {
                    setShowBiodataModal(true);
                  } else {
                    navigation.navigate(name);
                  }
                };

                const state = navigation.getState();
                const currentRouteName = state?.routes[state.index]?.name;

                if (
                  currentRouteName === "profile" &&
                  name !== "profile" &&
                  hasUnsavedChanges
                ) {
                  pendingNavigation.current = navigateToTab;
                  setShowDiscardModal(true);
                  return;
                }

                navigateToTab();
              },
            })}
          />
        ))}

        {/* Kept registered but hidden from the tab bar — see the comment
          above the TABS array. Re-add an entry to TABS to bring it back. */}
        <Tabs.Screen name="assignment" options={{ href: null }} />

        {/* The route still has to be registered when it's hidden, or the
          router falls back to listing it in the tab bar with a default label. */}
        {!showResultPins && (
          <Tabs.Screen name="result-pins" options={{ href: null }} />
        )}
      </Tabs>

      <AlertModal
        visible={showBiodataModal}
        icon="person-circle-outline"
        title="Complete Your Biodata"
        description="Please fill in your biodata in order to access your results."
        actionLabel="Complete Biodata"
        onAction={() => {
          setShowBiodataModal(false);
          router.push("./profile");
        }}
        onClose={() => setShowBiodataModal(false)}
      />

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
