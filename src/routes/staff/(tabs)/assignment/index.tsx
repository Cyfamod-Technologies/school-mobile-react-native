import { useMemo, useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AssignmentCard } from "~/components/assignments/assignment-card";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { SegmentedControl } from "~/components/ui/segmented-control";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useTeacherAssignments } from "~/features/assignments/hooks";
import { getAssignmentStatus } from "~/features/assignments/utils";
import type { TeacherAssignmentListFilter } from "~/features/assignments/types";
import { AssignmentComingSoon } from "~/components/assignments/assignment-coming-soon";
import { isAssignmentsEnabled } from "~/lib/config/features";

const FILTERS = [
  { label: "Active", value: "active" },
  { label: "Past", value: "past" },
  { label: "All", value: "all" },
];

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 gap-1 rounded-[22px] bg-muted p-4">
      <Text className="text-2xl font-bold text-foreground">{value}</Text>
      <Text className="text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}

export default function TeacherAssignmentsScreen() {
  if (!isAssignmentsEnabled) {
    return <AssignmentComingSoon audience="staff" />;
  }

  return <TeacherAssignmentFeature />;
}

function TeacherAssignmentFeature() {
  const colors = useThemeColors();
  const [filter, setFilter] = useState<TeacherAssignmentListFilter>("active");
  const { data, isLoading, isRefetching, error, refetch } =
    useTeacherAssignments(filter);
  const { data: allAssignmentData } = useTeacherAssignments("all");
  const metrics = useMemo(() => {
    const allAssignments = allAssignmentData ?? data ?? [];
    return {
      total: allAssignments.length,
      active: allAssignments.filter(
        (assignment) => getAssignmentStatus(assignment) === "active",
      ).length,
      submissions: allAssignments.reduce(
        (total, assignment) => total + assignment.statistics.submitted,
        0,
      ),
    };
  }, [allAssignmentData, data]);

  return (
    <Screen
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={refetch}
          tintColor={colors.primary}
        />
      }
    >
      <View className="flex-row items-start justify-between gap-4">
        <View className="flex-1 gap-1">
          <Text className="text-3xl font-bold text-foreground">
            Assignments
          </Text>
          <Text className="text-sm leading-5 text-muted-foreground">
            Create and manage work for your assigned classes.
          </Text>
        </View>
        <Button
          size="icon"
          onPress={() =>
            router.push(
              "/assignment/create" as Parameters<typeof router.push>[0],
            )
          }
          icon={
            <Ionicons
              name="add"
              size={24}
              color={colors["primary-foreground"]}
            />
          }
        >
          <View />
        </Button>
      </View>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row gap-3">
          <Metric label="Total" value={metrics.total} />
          <Metric label="Active" value={metrics.active} />
          <Metric label="Submitted" value={metrics.submissions} />
        </View>
        <SegmentedControl
          options={FILTERS}
          value={filter}
          onChange={(value) => setFilter(value as TeacherAssignmentListFilter)}
        />
      </Card>

      {isLoading ? (
        <View className="gap-4">
          <Skeleton className="h-64 rounded-[28px]" />
          <Skeleton className="h-64 rounded-[28px]" />
        </View>
      ) : error ? (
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
              Check your connection and try again.
            </Text>
          </View>
          <Button variant="outline" onPress={() => refetch()}>
            Try again
          </Button>
        </Card>
      ) : !data?.length ? (
        <Card className="items-center gap-5 rounded-[32px] p-8">
          <View className="bg-primary/20 h-20 w-20 items-center justify-center rounded-[28px]">
            <Ionicons name="library-outline" size={34} color={colors.primary} />
          </View>
          <View className="items-center gap-2">
            <Text className="text-center text-xl font-bold text-foreground">
              No {filter === "all" ? "" : `${filter} `}assignments
            </Text>
            <Text className="text-center text-sm leading-6 text-muted-foreground">
              {filter === "active"
                ? "Create an assignment for one of your assigned classes."
                : "Assignments matching this filter will appear here."}
            </Text>
          </View>
          {filter === "active" && (
            <Button
              onPress={() =>
                router.push(
                  "/assignment/create" as Parameters<typeof router.push>[0],
                )
              }
            >
              Create assignment
            </Button>
          )}
        </Card>
      ) : (
        <View className="gap-4">
          <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {data.length} assignment{data.length === 1 ? "" : "s"}
          </Text>
          {data.map((assignment) => (
            <AssignmentCard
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
