import { useCallback } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import {
  HeroStat,
  QuickAction,
} from "~/components/dashboard/dashboard-widgets";
import { Avatar } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { SchoolBrandingBar } from "~/components/school-branding-bar";
import { useThemeColors } from "~/lib/colors";
import {
  useGetStudentDashboard,
  useStudentSessions,
} from "~/features/student/hooks";
import { formatFullName } from "~/features/student/utils";
import { useGetProfile } from "~/features/auth/hooks";
import { useUnreadNotificationCount } from "~/features/notifications/hooks";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
type Href = Parameters<typeof router.push>[0];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Mirrors the loaded dashboard's layout so the page doesn't jump around
 * once real data arrives — shape and rhythm carry the same information a
 * plain "Loading…" label would, without the blank wait. */
function DashboardSkeleton() {
  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 24 }}
      className="bg-muted"
      header={
        <View className="gap-4 pb-4">
          <View className="flex-row items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </View>
          <View className="flex-row items-center gap-3">
            <View className="flex-1 gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </View>
            <Skeleton className="h-12 w-12 rounded-full" />
          </View>
        </View>
      }
    >
      {/* Hero snapshot */}
      <View
        className="gap-5 rounded-[28px] bg-secondary p-5"
        style={cardShadow}
      >
        <View className="flex-row items-start justify-between">
          <View className="gap-2">
            <Skeleton className="h-3 w-28 bg-white/20" />
            <Skeleton className="h-8 w-36 bg-white/20" />
          </View>
          <Skeleton className="h-7 w-20 rounded-full bg-white/20" />
        </View>

        <View className="bg-secondary-foreground/10 h-px" />

        <View className="flex-row gap-4">
          {[0, 1, 2].map((key) => (
            <View key={key} className="flex-1 gap-1.5">
              <Skeleton className="h-4 w-12 bg-white/20" />
              <Skeleton className="h-3 w-10 bg-white/20" />
            </View>
          ))}
        </View>
      </View>

      {/* Quick actions */}
      <View className="gap-3">
        <Text className="text-sm font-semibold text-muted-foreground">
          Quick actions
        </Text>
        <View className="flex-row gap-3">
          {[0, 1].map((key) => (
            <View
              key={key}
              className="flex-1 items-center gap-2 rounded-2xl bg-card p-4"
              style={cardShadow}
            >
              <Skeleton className="h-12 w-12 rounded-2xl" />
              <Skeleton className="h-3 w-14" />
            </View>
          ))}
        </View>
      </View>

      {/* Assigned subjects */}
      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1 gap-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-44" />
          </View>
          <Skeleton className="h-6 w-16 rounded-full" />
        </View>
        <View className="flex-row flex-wrap gap-2">
          {/* NativeWind needs literal class names to generate styles, so
              these are spelled out individually rather than built
              dynamically from an array. */}
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-7 w-20 rounded-full" />
          <Skeleton className="h-7 w-14 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </View>
      </Card>
    </Screen>
  );
}

export default function DashboardScreen() {
  const colors = useThemeColors();
  const role = useAuthStore((state) => state.role);
  const { data, isLoading, error, refetch } = useGetStudentDashboard();
  const { data: parentAccount } = useGetProfile(role === "parent");
  const { data: sessionsResult } = useStudentSessions();
  // Default to `true` (the backend's own default) until the setting loads,
  // matching the results screen's handling of the same flag.
  const requirePin = sessionsResult?.requirePinForPdfDownload ?? true;
  // Called unconditionally, before any of the early returns below — the hook
  // itself is role-gated internally, so it's simply 0 for the parent branch
  // rather than needing to be skipped here.
  const { count: unreadNotificationCount, refetch: refetchUnreadCount } =
    useUnreadNotificationCount();

  // Covers switching to this tab without ever backgrounding the app — the
  // app-foreground refetch (`refetchOnWindowFocus: "always"` on the hook)
  // only fires on an actual background/foreground transition.
  useFocusEffect(
    useCallback(() => {
      refetch();
      refetchUnreadCount();
    }, [refetch, refetchUnreadCount]),
  );

  // if (!role) {
  //   return (
  //     <Screen className="bg-muted">
  //       <Card className="rounded-[28px] p-5">
  //         <Text className="text-lg font-bold text-foreground">
  //           Loading dashboard…
  //         </Text>
  //       </Card>
  //     </Screen>
  //   );
  // }

  if (role === "parent" && !isDemoModeEnabled) {
    const parentName =
      parentAccount?.full_name || parentAccount?.name || "Parent";

    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 24 }}
        className="bg-muted"
      >
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-1.5">
            <Text className="text-2xl font-bold text-foreground">
              {greeting()}, {parentName.split(" ")[0]}
            </Text>
            <Text className="text-sm text-muted-foreground">
              Your parent account is connected.
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/profile" as Href)}
            className="rounded-full"
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Avatar value={parentName} size="lg" />
          </Pressable>
        </View>
        <Card className="gap-3 rounded-[28px] p-5">
          <View className="bg-primary/15 h-12 w-12 items-center justify-center rounded-2xl">
            <Ionicons name="people-outline" size={23} color={colors.primary} />
          </View>
          <Text className="text-lg font-bold text-foreground">
            Linked child access is not available yet
          </Text>
          <Text className="text-sm text-muted-foreground">
            The current server profile returns how many students are linked, but
            it does not return the child records needed for dashboard, result,
            profile, or assignment access.
          </Text>
          <View className="rounded-2xl bg-muted px-4 py-3">
            <Text className="text-xs text-muted-foreground">
              Linked students
            </Text>
            <Text className="text-2xl font-bold text-foreground">
              {parentAccount?.linkedStudentsCount ?? 0}
            </Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (isLoading && !data) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 24 }}
        className="bg-muted"
      >
        <Card className="gap-3 rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            Could not load dashboard
          </Text>
          <Text className="text-sm text-muted-foreground">
            {error?.message || "Please try again."}
          </Text>
          <Button onPress={() => refetch()}>Try again</Button>
        </Card>
      </Screen>
    );
  }

  const dashboard = data;
  const firstName = dashboard.profile.firstName || "Student";
  const subjects = [...new Set(dashboard.subjects)];

  // Assignments is deliberately absent: the feature is hidden from the tab bar
  // for now (see the student tab layout), so a quick action would be the one
  // way back into it.
  const quickActions: { label: string; icon: Icon; onPress: () => void }[] = [
    {
      label: "Results",
      icon: "document-text-outline",
      onPress: () => router.push("./results" as Href),
    },
    {
      label: "Attendance",
      icon: "calendar-outline",
      onPress: () => router.push("./attendance" as Href),
    },
    // Hidden when the school doesn't require a result PIN — there's nothing
    // for the student to do on that screen in that case.
    ...(requirePin
      ? [
          {
            label: "Result PINs",
            icon: "key-outline" as Icon,
            onPress: () => router.push("./result-pins" as Href),
          },
        ]
      : []),
  ];

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 24 }}
      className="bg-muted"
      header={
        <View className="pb-4">
          <SchoolBrandingBar
            name={dashboard.profile.schoolName}
            logoUrl={dashboard.profile.schoolLogoUrl}
          />
          <View className="flex-row items-center gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-lg font-bold text-foreground">
                {greeting()}, {firstName}
              </Text>
              <View className="flex-row">
                <Badge
                  label={`${dashboard.profile.class} ${dashboard.profile.classArm}`}
                  variant="outline"
                />
              </View>
            </View>
            <Pressable
              onPress={() => router.push("./notifications")}
              hitSlop={8}
              className="h-11 w-11 items-center justify-center rounded-full bg-card"
              accessibilityRole="button"
              accessibilityLabel={
                unreadNotificationCount > 0
                  ? `Notifications, ${unreadNotificationCount} unread`
                  : "Notifications"
              }
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color={colors.foreground}
              />
              {unreadNotificationCount > 0 && (
                <View className="absolute -right-0.5 -top-0.5 h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1">
                  <Text className="text-[10px] font-bold text-destructive-foreground">
                    {unreadNotificationCount > 9
                      ? "9+"
                      : unreadNotificationCount}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable
              onPress={() => router.push("./profile")}
              className="rounded-full"
              accessibilityRole="button"
              accessibilityLabel="Open profile"
            >
              <Avatar
                value={formatFullName(dashboard.profile)}
                src={dashboard.profile.profileImageUrl}
                size="lg"
              />
            </Pressable>
            {/* <Button
              variant="ghost"
              size="sm"
              className="bg-muted rounded-full"
              textClassName="text-muted-foreground text-xs"
              onPress={() => router.push("./profile")}
            >
              Edit Bio
            </Button> */}
          </View>
        </View>
      }
    >
      {/* Hero snapshot */}
      <View
        className="gap-5 rounded-[28px] bg-secondary p-5"
        style={cardShadow}
      >
        <View className="flex-row items-start justify-between">
          <View className="gap-1">
            <Text className="text-xs font-semibold uppercase tracking-wide text-white/70">
              Current session
            </Text>
            <Text className="text-3xl font-bold text-secondary-foreground">
              {dashboard.profile.session}
            </Text>
          </View>
          <View className="rounded-full bg-primary px-3 py-1.5">
            <Text className="text-xs font-bold text-primary-foreground">
              {dashboard.profile.term} term
            </Text>
          </View>
        </View>

        <View className="bg-secondary-foreground/10 h-px" />

        <View className="flex-row gap-4">
          <HeroStat label="Class" value={dashboard.profile.class} />
          <HeroStat label="Arm" value={dashboard.profile.classArm} />
          <HeroStat label="Subjects" value={String(subjects.length)} />
        </View>
      </View>

      {/* Quick actions */}
      <View className="gap-3">
        <Text className="text-sm font-semibold text-muted-foreground">
          Quick actions
        </Text>
        <View className="flex-row gap-3">
          {quickActions.map((action) => (
            <QuickAction key={action.label} {...action} />
          ))}
        </View>
      </View>

      {/* Assigned subjects */}
      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text className="text-xl font-bold text-foreground">
              Assigned subjects
            </Text>
            <Text className="text-sm text-muted-foreground">
              Subjects for your current class and arm.
            </Text>
          </View>
          <Badge label={`${subjects.length} total`} />
        </View>

        {subjects.length === 0 ? (
          <View className="items-center gap-2 py-6">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Ionicons
                name="library-outline"
                size={22}
                color={colors["muted-foreground"]}
              />
            </View>
            <Text className="text-center text-sm text-muted-foreground">
              No subjects assigned yet.
            </Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {subjects.map((subject) => (
              <Badge key={subject} label={subject} variant="outline" />
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}
