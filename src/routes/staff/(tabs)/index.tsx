import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Screen } from "~/components/screen";
import { Avater } from "~/components/ui/avater";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useGetStaffDashboard } from "~/features/staff/hooks";
import { DEMO_STAFF_DASHBOARD } from "~/features/staff/demo-data";
import { useTeacherAssignments } from "~/features/assignments/hooks";
import { useGetStaffStudents } from "~/features/staff-students/hooks";
import { useClasses } from "~/features/reference-data/hooks";

type SummaryIcon = React.ComponentProps<typeof Ionicons>["name"];

interface SummaryCardProps {
  label: string;
  value: string;
  icon: SummaryIcon;
  onPress?: () => void;
}

function SummaryCard({ label, value, icon, onPress }: SummaryCardProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={onPress ? `${label}: ${value}` : undefined}
      className="w-[48%] overflow-hidden rounded-[28px] active:opacity-80"
      style={cardShadow}
    >
      <LinearGradient
        colors={["#F8CF74", "#F2AA43"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          minHeight: 128,
          padding: 16,
          gap: 20,
          justifyContent: "flex-start",
        }}
      >
        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-white/35">
          <Ionicons name={icon} size={21} color={colors.foreground} />
        </View>
        <View className="gap-0.5">
          <Text
            className="text-foreground/75 text-xs font-semibold uppercase tracking-wide"
            numberOfLines={1}
          >
            {label}
          </Text>
          <Text
            className="text-xl font-bold text-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {value}
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function SubjectChip({ subject }: { subject: string }) {
  return (
    <View>
      <Text className="text-xs font-semibold text-foreground">{subject}</Text>
    </View>
  );
}

function isAdminRole(role: string) {
  return role.toLowerCase().includes("admin");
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

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="flex-row items-center justify-between">
        <View className="gap-1">
          <Text className="text-2xl font-bold text-foreground">
            Hello, {firstName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {admin
              ? "Here is your school operations snapshot."
              : "Here is your teaching snapshot."}
          </Text>
        </View>
        <Pressable
          onPress={() =>
            router.push("/profile" as Parameters<typeof router.push>[0])
          }
          className="rounded-full"
        >
          <Avater value={dashboard.profile.name} />
        </Pressable>
      </View>

      {isLoadingSummary ? (
        <View className="flex-row flex-wrap gap-3">
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          {!admin && <Skeleton className="h-32 w-[48%] rounded-[28px]" />}
        </View>
      ) : admin ? (
        <View className="flex-row flex-wrap gap-3">
          <SummaryCard
            label="Current session"
            value={dashboard.currentSession}
            icon="calendar-outline"
          />
          <SummaryCard
            label="Current term"
            value={dashboard.currentTerm}
            icon="book-outline"
          />
          <SummaryCard
            label="Total students"
            value={
              adminTotalStudents === undefined
                ? "—"
                : String(adminTotalStudents)
            }
            icon="people-outline"
          />
          <SummaryCard
            label="Total staff"
            value={
              adminTotalStaff === undefined ? "—" : String(adminTotalStaff)
            }
            icon="briefcase-outline"
          />
          <SummaryCard
            label="Classes"
            value={
              adminClassesCount === undefined ? "—" : String(adminClassesCount)
            }
            icon="school-outline"
          />
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-3">
          <SummaryCard
            label="Current session"
            value={dashboard.currentSession}
            icon="calendar-outline"
          />
          <SummaryCard
            label="Current term"
            value={dashboard.currentTerm}
            icon="book-outline"
          />
          <SummaryCard
            label="Assigned classes"
            value={String(dashboard.assignedClassesCount)}
            icon="people-outline"
          />
          <SummaryCard
            label="Subjects"
            value={String(dashboard.subjectsCount)}
            icon="library-outline"
          />
          <SummaryCard
            label="Role"
            value={dashboard.profile.role}
            icon="briefcase-outline"
          />
          <SummaryCard
            label="Active assignments"
            value={
              isAssignmentsError ? "—" : String(activeAssignments?.length ?? 0)
            }
            icon="clipboard-outline"
            onPress={() =>
              router.push("/assignment" as Parameters<typeof router.push>[0])
            }
          />
        </View>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text className="text-xl font-bold text-foreground">
              Assigned classes
            </Text>
            <Text className="text-sm text-muted-foreground">
              {admin
                ? "Classes and subjects currently available."
                : "Classes and subjects currently assigned to you."}
            </Text>
          </View>
          <View className="bg-primary/15 rounded-full px-3 py-1.5">
            <Text className="text-xs font-bold text-foreground">
              {dashboard.assignedClassesCount} total
            </Text>
          </View>
        </View>

        <View className="gap-3">
          {dashboard.classes.map((c) => (
            <View
              key={`${c.className}-${c.arm}`}
              className="gap-3 rounded-[24px] bg-muted p-4"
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
                  <SubjectChip key={subject} subject={subject} />
                ))}
              </View>
            </View>
          ))}
        </View>
      </Card>

      <Card className="gap-4 rounded-[28px] bg-foreground p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-background">
            Quick action
          </Text>
          <Text className="text-sm text-white/75">
            {admin
              ? "Open result tools for student records."
              : "Enter or update student results for your assigned classes."}
          </Text>
        </View>
        <Button
          onPress={() => router.push("./results")}
          className="bg-card"
          textClassName="text-foreground"
          icon={
            <Ionicons
              name="document-text-outline"
              size={18}
              color={colors.foreground}
            />
          }
        >
          Open Results
        </Button>
      </Card>
    </Screen>
  );
}
