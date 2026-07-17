import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge } from "~/components/ui/badge";
import { Card, cardShadow } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { SegmentedControl } from "~/components/ui/segmented-control";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import {
  useAssignmentSubmissions,
  useTeacherAssignment,
} from "~/features/assignments/hooks";

type SubmissionFilter = "submitted" | "pending" | "all";

const FILTERS = [
  { label: "Submitted", value: "submitted" },
  { label: "Pending", value: "pending" },
  { label: "All", value: "all" },
];

function Initials({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <View className="bg-primary/20 h-12 w-12 items-center justify-center rounded-full">
      <Text className="text-sm font-bold text-foreground">{initials}</Text>
    </View>
  );
}

export default function AssignmentSubmissionsScreen() {
  const colors = useThemeColors();
  const { assignmentId = "" } = useLocalSearchParams<{
    assignmentId: string;
  }>();
  const [filter, setFilter] = useState<SubmissionFilter>("submitted");
  const { data: assignment, isLoading: assignmentLoading } =
    useTeacherAssignment(assignmentId);
  const { data: submissions, isLoading: submissionsLoading } =
    useAssignmentSubmissions(assignmentId);

  const filtered = useMemo(
    () =>
      (submissions ?? []).filter(
        (submission) => filter === "all" || submission.status === filter,
      ),
    [filter, submissions],
  );

  if (assignmentLoading || submissionsLoading) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Skeleton className="h-44 rounded-[28px]" />
        <Skeleton className="h-20 rounded-[24px]" />
        <Skeleton className="h-20 rounded-[24px]" />
      </Screen>
    );
  }

  if (!assignment) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="rounded-[28px] p-6">
          <Text className="text-center text-muted-foreground">
            Assignment not found.
          </Text>
        </Card>
      </Screen>
    );
  }

  const progress = assignment.statistics.totalStudents
    ? Math.round(
        (assignment.statistics.submitted /
          assignment.statistics.totalStudents) *
          100,
      )
    : 0;

  return (
    <Screen
      variant="detail"
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
    >
      <Card className="gap-4 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">
            {assignment.title}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {assignment.subject.name} · {assignment.context.className}
          </Text>
        </View>
        <View className="flex-row items-end justify-between">
          <View>
            <Text className="text-3xl font-bold text-foreground">
              {assignment.statistics.submitted}/
              {assignment.statistics.totalStudents}
            </Text>
            <Text className="text-xs text-muted-foreground">Submitted</Text>
          </View>
          <Text className="text-sm font-bold text-primary">{progress}%</Text>
        </View>
        <View className="h-2.5 overflow-hidden rounded-full bg-muted">
          <View
            className="h-full rounded-full bg-primary"
            style={{ width: `${progress}%` }}
          />
        </View>
        <SegmentedControl
          options={FILTERS}
          value={filter}
          onChange={(value) => setFilter(value as SubmissionFilter)}
        />
      </Card>

      <View className="gap-3">
        <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {filtered.length} student{filtered.length === 1 ? "" : "s"}
        </Text>
        {filtered.length === 0 ? (
          <Card className="items-center gap-2 rounded-[28px] p-6">
            <Ionicons
              name="file-tray-outline"
              size={30}
              color={colors["muted-foreground"]}
            />
            <Text className="text-sm text-muted-foreground">
              No students match this filter.
            </Text>
          </Card>
        ) : (
          filtered.map((submission) => (
            <Pressable
              key={submission.id}
              disabled={submission.status === "pending"}
              onPress={() =>
                router.push(
                  `/assignment/${assignmentId}/submissions/${submission.id}` as Parameters<
                    typeof router.push
                  >[0],
                )
              }
              className="flex-row items-center gap-3 rounded-[24px] bg-card p-4 active:opacity-75"
              style={cardShadow}
            >
              <Initials name={submission.student.fullName} />
              <View className="flex-1 gap-1">
                <Text className="text-sm font-bold text-foreground">
                  {submission.student.fullName}
                </Text>
                <Text className="text-xs text-muted-foreground">
                  {submission.student.admissionNumber}
                </Text>
                {submission.submittedAt && (
                  <Text className="text-xs text-muted-foreground">
                    {format(new Date(submission.submittedAt), "d MMM · h:mm a")}
                  </Text>
                )}
              </View>
              <View className="items-end gap-2">
                {submission.status === "submitted" ? (
                  <Badge
                    label={submission.isLate ? "Late" : "On time"}
                    variant={submission.isLate ? "warning" : "success"}
                    dot
                  />
                ) : (
                  <Badge label="Pending" variant="outline" dot />
                )}
                {submission.status === "submitted" && (
                  <View className="flex-row items-center gap-1">
                    <Ionicons
                      name="attach-outline"
                      size={15}
                      color={colors["muted-foreground"]}
                    />
                    <Text className="text-xs text-muted-foreground">
                      {submission.attachments.length}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors["muted-foreground"]}
                    />
                  </View>
                )}
              </View>
            </Pressable>
          ))
        )}
      </View>
    </Screen>
  );
}
