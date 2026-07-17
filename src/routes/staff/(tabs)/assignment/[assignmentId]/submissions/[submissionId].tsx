import { Alert, Text, View } from "react-native";
import { format } from "date-fns";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AttachmentRow } from "~/components/assignments/attachment-row";
import { Badge } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import {
  useAssignmentSubmission,
  useTeacherAssignment,
} from "~/features/assignments/hooks";

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-4 rounded-[22px] bg-muted px-4 py-3">
      <Text className="text-sm text-muted-foreground">{label}</Text>
      <Text className="flex-1 text-right text-sm font-semibold text-foreground">
        {value}
      </Text>
    </View>
  );
}

export default function StudentSubmissionDetailScreen() {
  const colors = useThemeColors();
  const { assignmentId = "", submissionId = "" } = useLocalSearchParams<{
    assignmentId: string;
    submissionId: string;
  }>();
  const { data: assignment, isLoading: assignmentLoading } =
    useTeacherAssignment(assignmentId);
  const { data: submission, isLoading: submissionLoading } =
    useAssignmentSubmission(assignmentId, submissionId);

  if (assignmentLoading || submissionLoading) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Skeleton className="h-52 rounded-[28px]" />
        <Skeleton className="h-64 rounded-[28px]" />
      </Screen>
    );
  }

  if (!assignment || !submission) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="items-center gap-3 rounded-[28px] p-8">
          <Ionicons
            name="alert-circle-outline"
            size={34}
            color={colors.destructive}
          />
          <Text className="text-lg font-bold text-foreground">
            Submission unavailable
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      variant="detail"
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
    >
      <Card className="items-center gap-4 rounded-[28px] p-6">
        <View className="bg-primary/20 h-20 w-20 items-center justify-center rounded-full">
          <Text className="text-2xl font-bold text-foreground">
            {submission.student.fullName
              .split(" ")
              .map((part) => part[0])
              .slice(0, 2)
              .join("")}
          </Text>
        </View>
        <View className="items-center gap-1">
          <Text className="text-xl font-bold text-foreground">
            {submission.student.fullName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {submission.student.admissionNumber}
          </Text>
        </View>
        <Badge
          label={submission.isLate ? "Submitted late" : "Submitted on time"}
          variant={submission.isLate ? "warning" : "success"}
          dot
        />
      </Card>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">
          Submission details
        </Text>
        <InfoRow label="Assignment" value={assignment.title} />
        <InfoRow label="Subject" value={assignment.subject.name} />
        <InfoRow
          label="Submitted"
          value={
            submission.submittedAt
              ? format(new Date(submission.submittedAt), "d MMMM yyyy · h:mm a")
              : "Not available"
          }
        />
        <InfoRow label="Attempt" value={String(submission.attemptNumber)} />
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">
            Submitted files
          </Text>
          <Text className="text-sm text-muted-foreground">
            Open or download the student&apos;s latest submission.
          </Text>
        </View>
        {submission.attachments.map((attachment) => (
          <AttachmentRow
            key={attachment.id}
            attachment={attachment}
            onPress={() =>
              Alert.alert(
                "Open submission",
                "Authenticated file preview will be connected to the assignment API.",
              )
            }
          />
        ))}
      </Card>

      {submission.attemptNumber > 1 && (
        <Card className="border-primary/30 bg-primary/10 flex-row items-start gap-3 rounded-[28px] border p-5">
          <Ionicons name="refresh-outline" size={22} color={colors.primary} />
          <View className="flex-1 gap-1">
            <Text className="text-sm font-bold text-foreground">
              Replacement submission
            </Text>
            <Text className="text-xs leading-5 text-muted-foreground">
              This is attempt {submission.attemptNumber}. It replaced the
              student&apos;s previous submission.
            </Text>
          </View>
        </Card>
      )}
    </Screen>
  );
}
