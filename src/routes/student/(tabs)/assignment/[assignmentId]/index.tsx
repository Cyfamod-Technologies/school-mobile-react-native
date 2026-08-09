import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { isPast } from "date-fns";
import { AttachmentRow } from "~/components/assignments/attachment-row";
import { StudentAssignmentStatusBadge } from "~/components/assignments/student-assignment-status-badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useStudentAssignment } from "~/features/assignments/hooks";
import {
  formatAssignmentDate,
  formatAssignmentDueDate,
  formatSubmissionDate,
  getStudentAssignmentStatus,
} from "~/features/assignments/utils";
import { useGetStudentDashboard } from "~/features/student/hooks";
import { formatFullName } from "~/features/student/utils";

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
    <View className="flex-row items-center gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-muted">
        <Ionicons name={icon} size={19} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        <Text className="text-sm font-semibold text-foreground">{value}</Text>
      </View>
    </View>
  );
}

export default function StudentAssignmentDetailScreen() {
  const colors = useThemeColors();
  const { assignmentId = "" } = useLocalSearchParams<{
    assignmentId: string;
  }>();
  const role = useAuthStore((state) => state.role) ?? "student";
  const { data: dashboard } = useGetStudentDashboard();
  const assignmentQuery = useStudentAssignment(assignmentId);
  const assignment = assignmentQuery.data;

  if (assignmentQuery.isLoading) {
    return (
      <Screen
        variant="detail"
        className="bg-muted"
        contentContainerStyle={{ gap: 16 }}
      >
        <Skeleton className="h-40 rounded-[28px]" />
        <Skeleton className="h-72 rounded-[28px]" />
        <Skeleton className="h-52 rounded-[28px]" />
      </Screen>
    );
  }

  if (!assignment || assignmentQuery.error) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="items-center gap-4 rounded-[28px] p-6">
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color={colors.destructive}
          />
          <Text className="text-center text-lg font-bold text-foreground">
            Assignment unavailable
          </Text>
          <Button variant="outline" onPress={() => assignmentQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </Screen>
    );
  }

  const status = getStudentAssignmentStatus(assignment);
  const beforeDueDate = !isPast(new Date(assignment.dueAt));
  const canSubmit =
    role === "student" &&
    ((!assignment.submission &&
      (beforeDueDate || assignment.allowLateSubmission)) ||
      (Boolean(assignment.submission) &&
        assignment.allowResubmission &&
        beforeDueDate));

  const openAttachment = (name: string) => {
    Alert.alert(
      "Open attachment",
      `${name} will open here when the assignment file API is connected.`,
    );
  };

  return (
    <Screen
      variant="detail"
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 18 }}
    >
      {role === "parent" && (
        <Card className="bg-primary/10 flex-row items-center gap-3 rounded-[24px] p-4">
          <Ionicons name="eye-outline" size={22} color={colors.primary} />
          <Text className="flex-1 text-sm text-foreground">
            Viewing for{" "}
            {dashboard ? formatFullName(dashboard.profile) : "your child"}.
            Parent access is read-only.
          </Text>
        </Card>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-3">
          <View className="bg-primary/15 rounded-full px-3 py-1.5">
            <Text className="text-xs font-bold text-foreground">
              {assignment.subject.name}
            </Text>
          </View>
          <StudentAssignmentStatusBadge status={status} />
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
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <Text className="text-lg font-bold text-foreground">
          Assignment information
        </Text>
        <DetailRow
          icon="person-outline"
          label="Teacher"
          value={assignment.teacherName}
        />
        <DetailRow
          icon="calendar-outline"
          label="Date assigned"
          value={formatAssignmentDate(assignment.assignedAt)}
        />
        <DetailRow
          icon="alarm-outline"
          label="Due date"
          value={formatAssignmentDueDate(assignment.dueAt)}
        />
        <DetailRow
          icon="school-outline"
          label="Class"
          value={`${assignment.context.className}${
            assignment.context.classArm
              ? ` · ${assignment.context.classArm}`
              : ""
          }`}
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
          <Text className="text-lg font-bold text-foreground">
            Instructions
          </Text>
          <Text className="text-xs text-muted-foreground">
            Read the full assignment before submitting your work.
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
                onPress={() => openAttachment(attachment.name)}
              />
            ))}
          </View>
        )}
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-lg font-bold text-foreground">
            Submission status
          </Text>
          <StudentAssignmentStatusBadge status={status} />
        </View>

        {assignment.submission ? (
          <>
            <View className="bg-success/10 flex-row items-center gap-3 rounded-[22px] p-4">
              <Ionicons
                name="checkmark-circle"
                size={26}
                color={colors.success}
              />
              <View className="flex-1 gap-0.5">
                <Text className="text-sm font-bold text-foreground">
                  Submission successful
                </Text>
                <Text className="text-xs text-muted-foreground">
                  {formatSubmissionDate(assignment.submission.submittedAt)} ·
                  Attempt {assignment.submission.attemptNumber}
                </Text>
              </View>
            </View>
            <View className="gap-3">
              {assignment.submission.attachments.map((attachment) => (
                <AttachmentRow
                  key={attachment.id}
                  attachment={attachment}
                  onPress={() => openAttachment(attachment.name)}
                />
              ))}
            </View>
          </>
        ) : (
          <Text className="text-sm leading-6 text-muted-foreground">
            {status === "overdue"
              ? assignment.allowLateSubmission
                ? "The deadline has passed, but the teacher is accepting late submissions."
                : "The deadline has passed and late submissions are not accepted."
              : "No work has been submitted for this assignment yet."}
          </Text>
        )}

        {role === "student" && canSubmit && (
          <Button
            onPress={() =>
              router.push(
                `/assignment/${assignment.id}/submit` as Parameters<
                  typeof router.push
                >[0],
              )
            }
            icon={
              <Ionicons
                name="cloud-upload-outline"
                size={19}
                color={colors["primary-foreground"]}
              />
            }
          >
            {assignment.submission
              ? "Replace submission"
              : status === "overdue"
                ? "Submit late"
                : "Submit assignment"}
          </Button>
        )}

        {role === "student" && assignment.submission && !canSubmit && (
          <Text className="text-sm text-muted-foreground">
            You have already submitted this assignment. Resubmission is not
            available.
          </Text>
        )}
      </Card>
    </Screen>
  );
}
