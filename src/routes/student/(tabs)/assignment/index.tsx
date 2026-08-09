import { useMemo, useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StudentAssignmentCard } from "~/components/assignments/student-assignment-card";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { SegmentedControl } from "~/components/ui/segmented-control";
import { Skeleton } from "~/components/ui/skeleton";
import { Button } from "~/components/ui/button";
import { useThemeColors } from "~/lib/colors";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useStudentAssignments } from "~/features/assignments/hooks";
import { getStudentAssignmentStatus } from "~/features/assignments/utils";
import { useGetStudentDashboard } from "~/features/student/hooks";
import { formatFullName } from "~/features/student/utils";
import type { StudentAssignmentListFilter } from "~/features/assignments/types";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { AssignmentComingSoon } from "~/components/assignments/assignment-coming-soon";
import { isAssignmentsEnabled } from "~/lib/config/features";

const FILTERS = [
  { label: "Pending", value: "pending" },
  { label: "Submitted", value: "submitted" },
  { label: "Overdue", value: "overdue" },
  { label: "All", value: "all" },
];

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <View className="w-[48%] gap-1 rounded-[22px] bg-muted p-4">
      <Text className="text-2xl font-bold text-foreground">{value}</Text>
      <Text className="text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}

export default function StudentAssignmentsScreen() {
  if (!isAssignmentsEnabled) {
    return <AssignmentComingSoon audience="student" />;
  }

  return <StudentAssignmentFeature />;
}

function StudentAssignmentFeature() {
  const colors = useThemeColors();
  const storedRole = useAuthStore((state) => state.role);
  const role = storedRole ?? "student";
  const [filter, setFilter] = useState<StudentAssignmentListFilter>("pending");
  const assignmentsQuery = useStudentAssignments(filter);
  const allAssignmentsQuery = useStudentAssignments("all");
  const { data: dashboard } = useGetStudentDashboard();
  const studentName = dashboard ? formatFullName(dashboard.profile) : undefined;

  const metrics = useMemo(() => {
    const assignments = allAssignmentsQuery.data ?? [];
    return {
      total: assignments.length,
      submitted: assignments.filter(
        (assignment) => getStudentAssignmentStatus(assignment) === "submitted",
      ).length,
      pending: assignments.filter(
        (assignment) => getStudentAssignmentStatus(assignment) === "pending",
      ).length,
      overdue: assignments.filter(
        (assignment) => getStudentAssignmentStatus(assignment) === "overdue",
      ).length,
    };
  }, [allAssignmentsQuery.data]);

  const refresh = () => {
    void Promise.all([
      assignmentsQuery.refetch(),
      allAssignmentsQuery.refetch(),
    ]);
  };

  if (!storedRole) {
    return (
      <Screen className="bg-muted">
        <Card className="rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            Loading assignments…
          </Text>
        </Card>
      </Screen>
    );
  }

  if (role === "parent" && !isDemoModeEnabled) {
    return (
      <Screen
        className="bg-muted"
        contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
      >
        <View className="gap-1">
          <Text className="text-3xl font-bold text-foreground">
            Assignments
          </Text>
          <Text className="text-sm text-muted-foreground">
            Monitor a linked child&apos;s assignment progress.
          </Text>
        </View>
        <Card className="items-center gap-4 rounded-[28px] p-6">
          <Ionicons
            name="lock-closed-outline"
            size={34}
            color={colors["muted-foreground"]}
          />
          <View className="items-center gap-1">
            <Text className="text-center text-lg font-bold text-foreground">
              Parent assignment access is not available yet
            </Text>
            <Text className="text-center text-sm text-muted-foreground">
              The server does not yet expose parent-scoped child or assignment
              APIs.
            </Text>
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={
            assignmentsQuery.isRefetching || allAssignmentsQuery.isRefetching
          }
          onRefresh={refresh}
          tintColor={colors.primary}
        />
      }
    >
      <View className="gap-1">
        <Text className="text-3xl font-bold text-foreground">Assignments</Text>
        <Text className="text-sm leading-5 text-muted-foreground">
          {role === "parent"
            ? `Monitor${studentName ? ` ${studentName}'s` : " your child's"} assignment progress.`
            : "View your class work, deadlines, and submission history."}
        </Text>
      </View>

      {role === "parent" && (
        <Card className="bg-primary/10 flex-row items-center gap-3 rounded-[24px] p-4">
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-card">
            <Ionicons name="eye-outline" size={22} color={colors.primary} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-sm font-bold text-foreground">
              Parent view
            </Text>
            <Text className="text-xs leading-5 text-muted-foreground">
              You can review instructions and submission status. Only the
              student can submit work.
            </Text>
          </View>
        </Card>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        {allAssignmentsQuery.isLoading ? (
          <View className="flex-row flex-wrap gap-3">
            <Skeleton className="h-20 w-[48%] rounded-[22px]" />
            <Skeleton className="h-20 w-[48%] rounded-[22px]" />
            <Skeleton className="h-20 w-[48%] rounded-[22px]" />
            <Skeleton className="h-20 w-[48%] rounded-[22px]" />
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-3">
            <Metric label="Total assignments" value={metrics.total} />
            <Metric label="Submitted" value={metrics.submitted} />
            <Metric label="Pending" value={metrics.pending} />
            <Metric label="Overdue" value={metrics.overdue} />
          </View>
        )}
        <SegmentedControl
          options={FILTERS}
          value={filter}
          onChange={(value) => setFilter(value as StudentAssignmentListFilter)}
        />
      </Card>

      {assignmentsQuery.isLoading ? (
        <View className="gap-4">
          <Skeleton className="h-64 rounded-[28px]" />
          <Skeleton className="h-64 rounded-[28px]" />
        </View>
      ) : assignmentsQuery.error ? (
        <Card className="items-center gap-4 rounded-[28px] p-6">
          <Ionicons
            name="cloud-offline-outline"
            size={34}
            color={colors["muted-foreground"]}
          />
          <View className="items-center gap-1">
            <Text className="text-lg font-bold text-foreground">
              Could not load assignments
            </Text>
            <Text className="text-center text-sm text-muted-foreground">
              {assignmentsQuery.error.message}
            </Text>
          </View>
          <Button variant="outline" onPress={() => assignmentsQuery.refetch()}>
            Try again
          </Button>
        </Card>
      ) : !assignmentsQuery.data?.length ? (
        <Card className="items-center gap-5 rounded-[32px] p-8">
          <View className="bg-primary/20 h-20 w-20 items-center justify-center rounded-[28px]">
            <Ionicons name="library-outline" size={34} color={colors.primary} />
          </View>
          <View className="items-center gap-2">
            <Text className="text-center text-xl font-bold text-foreground">
              No {filter === "all" ? "" : `${filter} `}assignments
            </Text>
            <Text className="text-center text-sm leading-6 text-muted-foreground">
              Assignments matching this filter will appear here.
            </Text>
          </View>
        </Card>
      ) : (
        <View className="gap-4">
          <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {assignmentsQuery.data.length} assignment
            {assignmentsQuery.data.length === 1 ? "" : "s"}
          </Text>
          {assignmentsQuery.data.map((assignment) => (
            <StudentAssignmentCard
              key={assignment.id}
              assignment={assignment}
              onPress={() =>
                router.push(
                  `/assignment/${assignment.id}` as Parameters<
                    typeof router.push
                  >[0],
                )
              }
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
