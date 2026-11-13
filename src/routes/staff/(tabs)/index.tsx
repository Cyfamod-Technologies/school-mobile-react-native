import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import {
  HeroStat,
  QuickAction,
} from "~/components/dashboard/dashboard-widgets";
import { Avatar } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { SchoolBrandingBar } from "~/components/school-branding-bar";
import { useThemeColors } from "~/lib/colors";
import { formatTermName } from "~/lib/utils/helpers";
import {
  useIsAdmin,
  useGetStaffDashboard,
  useCurrentAcademicPeriod,
  useCurrentSessionClasses,
} from "~/features/staff/hooks";
import { DEMO_STAFF_DASHBOARD } from "~/features/staff/demo-data";
import { useTeacherAssignments } from "~/features/assignments/hooks";
import { useClassTeacherAssignments } from "~/features/attendance/hooks";
import { useGetSchoolBranding } from "~/features/school/hooks";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
type Href = Parameters<typeof router.push>[0];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardScreen() {
  const colors = useThemeColors();
  const { data, isLoading } = useGetStaffDashboard();
  const { data: schoolBranding } = useGetSchoolBranding();
  const period = useCurrentAcademicPeriod();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const firstName = dashboard.profile.name.split(" ")[0] ?? "Staff";
  const isAdmin = useIsAdmin();
  // `data`/`isError` are only read by the commented-out "Active" hero stat
  // below; the query stays because `isLoadingAssignments` still gates the hero
  // skeleton and the assigned-classes card.
  const {
    // data: activeAssignments,
    isLoading: isLoadingAssignments,
    // isError: isAssignmentsError,
  } = useTeacherAssignments("active", !isLoading && !isAdmin);
  // Waiting on the period too, so the hero never flashes "Term not set" while
  // the school request that carries the term is still in flight.
  const isLoadingSummary =
    isLoading || period.isLoading || (!isAdmin && isLoadingAssignments);
  const { canTakeAttendance } = useClassTeacherAssignments();
  // Only this session's assignments — the dashboard payload carries every
  // session the teacher has ever been assigned in.
  const { classes: currentClasses, subjectsCount: currentSubjectsCount } =
    useCurrentSessionClasses();
  const adminTotalStudents = dashboard.adminStats?.totalStudents;
  const adminTotalStaff = dashboard.adminStats?.totalStaff;
  const adminTotalParents = dashboard.adminStats?.totalParents;
  // const activeAssignmentsLabel = isAssignmentsError
  //   ? "—"
  //   : String(activeAssignments?.length ?? 0);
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
    // Class teachers only — the backend refuses attendance writes from anyone
    // else, so offering it to a subject teacher would be a dead end.
    ...(canTakeAttendance
      ? [
          {
            label: "Attendance",
            icon: "checkbox-outline" as Icon,
            onPress: () => router.push("./attendance" as Href),
          },
        ]
      : []),
    {
      label: "Profile",
      icon: "person-outline",
      onPress: () => router.push("/profile" as Href),
    },
  ];

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 24 }}
      className="bg-muted"
      header={
        <View className="pb-3">
          <SchoolBrandingBar
            name={schoolBranding?.name}
            logoUrl={schoolBranding?.logoUrl}
          />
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
              <Avatar
                src={dashboard.profile.photoUrl}
                value={dashboard.profile.name}
                size="lg"
              />
            </Pressable>
          </View>
        </View>
      }
    >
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
                {period.sessionName || "Not set"}
              </Text>
            </View>
            <View className="rounded-full bg-primary px-3 py-1.5">
              <Text className="text-xs font-bold text-primary-foreground">
                {formatTermName(period.termName) || "Term not set"}
              </Text>
            </View>
          </View>

          <View className="bg-secondary-foreground/10 h-px" />

          <View className="flex-row gap-4">
            {isAdmin ? (
              <>
                <HeroStat label="Students" value={dash(adminTotalStudents)} />
                <HeroStat label="Staff" value={dash(adminTotalStaff)} />
                <HeroStat label="Parents" value={dash(adminTotalParents)} />
              </>
            ) : (
              <>
                <HeroStat
                  label="Classes"
                  value={String(currentClasses.length)}
                />
                {/* Hidden rather than shown as "0" — a teacher with no
                    subject assigned has nothing to read off this tile. */}
                {currentSubjectsCount > 0 && (
                  <HeroStat
                    label="Subjects"
                    value={String(currentSubjectsCount)}
                  />
                )}
                {/* Active-assignment count isn't wanted on the overview card.
                    Kept for when/if it's wanted back. */}
                {/* <HeroStat label="Active" value={activeAssignmentsLabel} /> */}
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
        <View className="gap-3">
          {/* RN has no CSS grid — row of 3, or two rows of 2 when Attendance
              is included so four tiles don't crush into one line. */}
          {(canTakeAttendance
            ? [quickActions.slice(0, 2), quickActions.slice(2)]
            : [quickActions]
          ).map((row, rowIndex) => (
            <View key={rowIndex} className="flex-row gap-3">
              {row.map((action) => (
                <QuickAction key={action.label} {...action} />
              ))}
            </View>
          ))}
        </View>
      </View>

      {!isAdmin && (
        <Card className="gap-4 rounded-[28px] p-5">
          <View className="gap-1">
            <Text className="text-xl font-bold text-foreground">
              Assigned classes
            </Text>
            <Text className="text-sm text-muted-foreground">
              Classes and subjects assigned to you this session.
            </Text>
          </View>

          {isLoadingSummary ? (
            <View className="gap-3">
              <Skeleton className="h-20 rounded-[24px]" />
              <Skeleton className="h-20 rounded-[24px]" />
            </View>
          ) : currentClasses.length === 0 ? (
            <View className="items-center gap-2 py-6">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Ionicons
                  name="school-outline"
                  size={22}
                  color={colors["muted-foreground"]}
                />
              </View>
              <Text className="text-center text-sm text-muted-foreground">
                No classes assigned to you yet.
              </Text>
            </View>
          ) : (
            <View className="gap-3">
              {currentClasses.map((c) => (
                <View
                  key={c.contextKey}
                  className="gap-2 rounded-[24px] bg-muted p-4"
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-base font-bold text-foreground">
                      {[c.className, c.arm].filter(Boolean).join(" ")}
                    </Text>
                    <Text
                      className="text-xs text-muted-foreground"
                      numberOfLines={1}
                    >
                      {c.session}
                    </Text>
                  </View>
                  {/* Skipped entirely when the class carries no subjects, so
                      the row doesn't leave an empty gap under the heading. */}
                  {c.subjects.length > 0 && (
                    <View className="flex-row flex-wrap gap-2">
                      {c.subjects.map((subject) => (
                        <Badge
                          key={subject}
                          label={subject}
                          variant="outline"
                        />
                      ))}
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
        </Card>
      )}
    </Screen>
  );
}
