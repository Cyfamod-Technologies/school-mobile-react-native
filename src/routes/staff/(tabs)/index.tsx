import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Avatar } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useGetStaffDashboard } from "~/features/staff/hooks";
import { DEMO_STAFF_DASHBOARD } from "~/features/staff/demo-data";
import { useTeacherAssignments } from "~/features/assignments/hooks";
import { useGetStaffStudents } from "~/features/staff-students/hooks";
import { useClasses } from "~/features/reference-data/hooks";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
type Href = Parameters<typeof router.push>[0];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function isAdminRole(role: string) {
  return role.toLowerCase().includes("admin");
}

// One inline figure inside the navy hero card.
function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-1">
      <Text className="text-xl font-bold text-secondary-foreground">
        {value}
      </Text>
      <Text className="text-xs font-medium text-white/70">{label}</Text>
    </View>
  );
}

// Rounded icon tile linking to a real destination (quick-actions grid).
function QuickAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
}) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-1 items-center gap-2 rounded-2xl bg-card p-4 active:opacity-80"
      style={cardShadow}
    >
      <View className="bg-primary/15 h-12 w-12 items-center justify-center rounded-2xl">
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <Text className="text-xs font-semibold text-foreground">{label}</Text>
    </Pressable>
  );
}

export default function DashboardScreen() {
  const colors = useThemeColors();
  const { data, isLoading } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const firstName = dashboard.profile.name.split(" ")[0] ?? "Staff";
  const admin = isAdminRole(dashboard.profile.role);
  const {
    data: activeAssignments,
    isLoading: isLoadingAssignments,
    isError: isAssignmentsError,
  } = useTeacherAssignments("active", !isLoading && !admin);
  const { data: adminStudents, isLoading: isLoadingAdminStudents } =
    useGetStaffStudents({}, !isLoading && admin);
  const { data: adminClasses, isLoading: isLoadingAdminClasses } = useClasses(
    !isLoading && admin,
  );
  const isLoadingSummary =
    isLoading ||
    (admin
      ? isLoadingAdminStudents || isLoadingAdminClasses
      : isLoadingAssignments);
  const adminTotalStudents =
    dashboard.adminStats?.totalStudents ?? adminStudents?.length;
  const adminTotalStaff = dashboard.adminStats?.totalStaff;
  const adminClassesCount =
    dashboard.adminStats?.classes ?? adminClasses?.length;
  const activeAssignmentsLabel = isAssignmentsError
    ? "—"
    : String(activeAssignments?.length ?? 0);
  const dash = (n: number | undefined) => (n === undefined ? "—" : String(n));

  const quickActions: { label: string; icon: Icon; onPress: () => void }[] = [
    {
      label: "Results",
      icon: "document-text-outline",
      onPress: () => router.push("./results" as Href),
    },
    {
      label: "Students",
      icon: "people-outline",
      onPress: () => router.push("./students" as Href),
    },
    {
      label: "Assignments",
      icon: "library-outline",
      onPress: () => router.push("./assignment" as Href),
    },
  ];

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 24 }}
      className="bg-background"
    >
      {/* Greeting header */}
      <View className="flex-row items-center justify-between">
        <View className="flex-1 gap-1.5">
          <Text className="text-2xl font-bold text-foreground">
            {greeting()}, {firstName}
          </Text>
          <View className="flex-row">
            <Badge label={dashboard.profile.role} variant="outline" />
          </View>
        </View>
        <Pressable
          onPress={() => router.push("/profile" as Href)}
          className="rounded-full"
          accessibilityRole="button"
          accessibilityLabel="Open profile"
        >
          <Avatar value={dashboard.profile.name} size="lg" />
        </Pressable>
      </View>

      {/* Hero snapshot */}
      {isLoadingSummary ? (
        <Skeleton className="h-40 rounded-[28px]" />
      ) : (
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
                {dashboard.currentSession}
              </Text>
            </View>
            <View className="rounded-full bg-primary px-3 py-1.5">
              <Text className="text-xs font-bold text-primary-foreground">
                {dashboard.currentTerm} term
              </Text>
            </View>
          </View>

          <View className="bg-secondary-foreground/10 h-px" />

          <View className="flex-row">
            {admin ? (
              <>
                <HeroStat label="Students" value={dash(adminTotalStudents)} />
                <HeroStat label="Staff" value={dash(adminTotalStaff)} />
                <HeroStat label="Classes" value={dash(adminClassesCount)} />
              </>
            ) : (
              <>
                <HeroStat
                  label="Classes"
                  value={String(dashboard.assignedClassesCount)}
                />
                <HeroStat
                  label="Subjects"
                  value={String(dashboard.subjectsCount)}
                />
                <HeroStat label="Active" value={activeAssignmentsLabel} />
              </>
            )}
          </View>
        </View>
      )}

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

      {/* Assigned classes */}
      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text className="text-xl font-bold text-foreground">
              {admin ? "Classes" : "Assigned classes"}
            </Text>
            <Text className="text-sm text-muted-foreground">
              {admin
                ? "Classes and subjects currently available."
                : "Classes and subjects currently assigned to you."}
            </Text>
          </View>
          <Badge label={`${dashboard.assignedClassesCount} total`} />
        </View>

        {isLoadingSummary ? (
          <View className="gap-3">
            <Skeleton className="h-20 rounded-[24px]" />
            <Skeleton className="h-20 rounded-[24px]" />
          </View>
        ) : dashboard.classes.length === 0 ? (
          <View className="items-center gap-2 py-6">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Ionicons
                name="school-outline"
                size={22}
                color={colors["muted-foreground"]}
              />
            </View>
            <Text className="text-center text-sm text-muted-foreground">
              {admin
                ? "No classes available yet."
                : "No classes assigned to you yet."}
            </Text>
          </View>
        ) : (
          <View className="gap-3">
            {dashboard.classes.map((c) => (
              <View
                key={`${c.className}-${c.arm}`}
                className="gap-2 rounded-[24px] bg-muted p-4"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-base font-bold text-foreground">
                    {c.className} {c.arm}
                  </Text>
                  <Text
                    className="text-xs text-muted-foreground"
                    numberOfLines={1}
                  >
                    {c.session}
                  </Text>
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {c.subjects.map((subject) => (
                    <Badge key={subject} label={subject} variant="outline" />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}
