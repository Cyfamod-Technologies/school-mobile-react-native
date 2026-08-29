import { Alert, Pressable, Text, View } from "react-native";
import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AssignmentStatusBadge } from "~/components/assignments/assignment-status-badge";
import { AttachmentRow } from "~/components/assignments/attachment-row";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { formatTermName } from "~/lib/utils/helpers";
import {
  useDeleteTeacherAssignment,
  useTeacherAssignment,
} from "~/features/assignments/hooks";
import {
  formatAssignmentDueDate,
  formatAssignmentDueDistance,
  getAssignmentStatus,
} from "~/features/assignments/utils";

function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "success" | "warning" | "destructive";
}) {
  const textClass =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : tone === "destructive"
          ? "text-destructive"
          : "text-foreground";

  return (
    <View className="w-[48%] gap-1 rounded-[22px] bg-muted p-4">
      <Text className={`text-2xl font-bold ${textClass}`}>{value}</Text>
      <Text className="text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-3 rounded-[22px] bg-muted p-4">
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-card">
        <Ionicons name={icon} size={19} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        <Text className="text-sm font-semibold text-foreground">{value}</Text>
      </View>
    </View>
  );
}

export default function AssignmentDetailScreen() {
  const colors = useThemeColors();
  const { assignmentId = "" } = useLocalSearchParams<{
    assignmentId: string;
  }>();
  const {
    data: assignment,
    isLoading,
    error,
  } = useTeacherAssignment(assignmentId);
  const deleteAssignment = useDeleteTeacherAssignment();

  if (isLoading) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Skeleton className="h-56 rounded-[28px]" />
        <Skeleton className="h-72 rounded-[28px]" />
        <Skeleton className="h-64 rounded-[28px]" />
      </Screen>
    );
  }

  if (!assignment || error) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="items-center gap-3 rounded-[28px] p-8">
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color={colors.destructive}
          />
          <Text className="text-lg font-bold text-foreground">
            Assignment unavailable
          </Text>
          <Text className="text-center text-sm text-muted-foreground">
            It may have been deleted or you may no longer have access.
          </Text>
        </Card>
      </Screen>
    );
  }

  const status = getAssignmentStatus(assignment);
  const confirmDelete = () => {
    Alert.alert(
      "Delete assignment?",
      "Students and parents will no longer be able to view this assignment.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            deleteAssignment.mutate(assignment.id, {
              onSuccess: () =>
                router.replace(
                  "/assignment" as Parameters<typeof router.replace>[0],
                ),
            }),
        },
      ],
    );
  };

  return (
    <Screen
      variant="detail"
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
    >
      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center gap-2">
          <View className="bg-primary/15 rounded-full px-3 py-1.5">
            <Text className="text-xs font-bold text-foreground">
              {assignment.subject.name}
            </Text>
          </View>
          <AssignmentStatusBadge status={status} />
        </View>
        <View className="gap-2">
          <Text className="text-2xl font-bold text-foreground">
            {assignment.title}
          </Text>
          {assignment.description && (
            <Text className="text-sm leading-6 text-muted-foreground">
              {assignment.description}
            </Text>
          )}
        </View>
        <View className="rounded-[22px] bg-secondary p-4">
          <Text className="text-xs font-semibold uppercase tracking-wide text-white/70">
            {formatAssignmentDueDistance(assignment.dueAt)}
          </Text>
          <Text className="mt-1 text-lg font-bold text-secondary-foreground">
            {formatAssignmentDueDate(assignment.dueAt)}
          </Text>
        </View>
      </Card>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">
          Assignment details
        </Text>
        <DetailRow
          icon="people-outline"
          label="Class"
          value={`${assignment.context.className}${
            assignment.context.classArm
              ? ` · ${assignment.context.classArm}`
              : ""
          }`}
        />
        <DetailRow
          icon="calendar-outline"
          label="Academic period"
          value={`${assignment.context.session} · ${formatTermName(assignment.context.term)}`}
        />
        <DetailRow
          icon="create-outline"
          label="Assigned"
          value={format(new Date(assignment.createdAt), "d MMMM yyyy")}
        />
        <DetailRow
          icon="cloud-upload-outline"
          label="Student submission"
          value={
            assignment.submissionType === "both"
              ? "Documents or images"
              : assignment.submissionType === "document"
                ? "Documents only"
                : "Images only"
          }
        />
        {assignment.totalMarks !== undefined && (
          <DetailRow
            icon="ribbon-outline"
            label="Total marks"
            value={String(assignment.totalMarks)}
          />
        )}
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">Content</Text>
          <Text className="text-sm text-muted-foreground">
            What students see when they open the assignment.
          </Text>
        </View>
        {assignment.contentType === "typed" ? (
          <View className="rounded-[22px] bg-muted p-4">
            <Text className="text-sm leading-6 text-foreground">
              {assignment.contentText}
            </Text>
          </View>
        ) : (
          <View className="gap-3">
            {assignment.attachments.map((attachment) => (
              <AttachmentRow
                key={attachment.id}
                attachment={attachment}
                onPress={() =>
                  Alert.alert(
                    "Attachment preview",
                    "Secure file preview will be connected when the upload API is available.",
                  )
                }
              />
            ))}
          </View>
        )}
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text className="text-xl font-bold text-foreground">
              Submissions
            </Text>
            <Text className="text-sm text-muted-foreground">
              Track who has submitted and who is still pending.
            </Text>
          </View>
          <Pressable
            onPress={() =>
              router.push(
                `/assignment/${assignment.id}/submissions` as Parameters<
                  typeof router.push
                >[0],
              )
            }
            className="bg-primary/15 rounded-full px-3 py-2"
          >
            <Text className="text-xs font-bold text-foreground">View all</Text>
          </Pressable>
        </View>
        <View className="flex-row flex-wrap justify-between gap-y-3">
          <StatTile
            label="Total students"
            value={assignment.statistics.totalStudents}
          />
          <StatTile
            label="Submitted"
            value={assignment.statistics.submitted}
            tone="success"
          />
          <StatTile
            label="Pending"
            value={assignment.statistics.pending}
            tone="warning"
          />
          <StatTile
            label="Overdue"
            value={assignment.statistics.overdue}
            tone="destructive"
          />
        </View>
        <Button
          variant="secondary"
          onPress={() =>
            router.push(
              `/assignment/${assignment.id}/submissions` as Parameters<
                typeof router.push
              >[0],
            )
          }
        >
          View student submissions
        </Button>
      </Card>

      <View className="flex-row gap-3">
        {status === "active" && (
          <Button
            variant="outline"
            className="flex-1"
            onPress={() =>
              router.push(
                `/assignment/${assignment.id}/edit` as Parameters<
                  typeof router.push
                >[0],
              )
            }
          >
            Edit
          </Button>
        )}
        <Button
          variant="destructive"
          className="flex-1"
          loading={deleteAssignment.isPending}
          onPress={confirmDelete}
        >
          Delete
        </Button>
      </View>
    </Screen>
  );
}
