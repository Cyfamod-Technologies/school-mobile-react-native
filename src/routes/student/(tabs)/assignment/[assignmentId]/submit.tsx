import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AttachmentRow } from "~/components/assignments/attachment-row";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  useStudentAssignment,
  useSubmitStudentAssignment,
} from "~/features/assignments/hooks";
import type { AssignmentAttachment } from "~/features/assignments/types";

export default function SubmitStudentAssignmentScreen() {
  const colors = useThemeColors();
  const { assignmentId = "" } = useLocalSearchParams<{
    assignmentId: string;
  }>();
  const role = useAuthStore((state) => state.role) ?? "student";
  const assignmentQuery = useStudentAssignment(assignmentId);
  const submitAssignment = useSubmitStudentAssignment(assignmentId);
  const [attachments, setAttachments] = useState<AssignmentAttachment[]>([]);
  const assignment = assignmentQuery.data;

  if (role === "parent") {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="items-center gap-4 rounded-[28px] p-7">
          <Ionicons
            name="lock-closed-outline"
            size={36}
            color={colors.primary}
          />
          <View className="items-center gap-2">
            <Text className="text-center text-xl font-bold text-foreground">
              Student action only
            </Text>
            <Text className="text-center text-sm leading-6 text-muted-foreground">
              Parent accounts can monitor assignments but cannot submit work.
            </Text>
          </View>
          <Button variant="outline" onPress={() => router.back()}>
            Return to details
          </Button>
        </Card>
      </Screen>
    );
  }

  if (assignmentQuery.isLoading) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Skeleton className="h-72 rounded-[28px]" />
      </Screen>
    );
  }

  if (!assignment) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="items-center gap-4 rounded-[28px] p-6">
          <Text className="text-lg font-bold text-foreground">
            Assignment unavailable
          </Text>
          <Button variant="outline" onPress={() => router.back()}>
            Go back
          </Button>
        </Card>
      </Screen>
    );
  }

  const acceptsDocuments = assignment.submissionType !== "image";
  const acceptsImages = assignment.submissionType !== "document";

  const addAttachment = (kind: "document" | "image") => {
    const timestamp = Date.now();
    const attachment: AssignmentAttachment =
      kind === "document"
        ? {
            id: `student-document-${timestamp}`,
            name: `Assignment-response-${attachments.length + 1}.pdf`,
            mimeType: "application/pdf",
            sizeBytes: 860_000,
          }
        : {
            id: `student-image-${timestamp}`,
            name: `Assignment-photo-${attachments.length + 1}.jpg`,
            mimeType: "image/jpeg",
            sizeBytes: 1_320_000,
          };

    setAttachments((current) =>
      assignment.allowMultipleFiles ? [...current, attachment] : [attachment],
    );
  };

  const handleSubmit = () => {
    submitAssignment.mutate(attachments, {
      onSuccess: () =>
        router.replace(
          `/assignment/${assignment.id}` as Parameters<
            typeof router.replace
          >[0],
        ),
    });
  };

  return (
    <Screen
      variant="detail"
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 18 }}
    >
      <Card className="gap-3 rounded-[28px] p-5">
        <View className="bg-primary/15 self-start rounded-full px-3 py-1.5">
          <Text className="text-xs font-bold text-foreground">
            {assignment.subject.name}
          </Text>
        </View>
        <Text className="text-xl font-bold text-foreground">
          {assignment.title}
        </Text>
        <Text className="text-sm leading-6 text-muted-foreground">
          Upload your completed work below. Review every selected file before
          submitting.
        </Text>
      </Card>

      {assignment.submission && (
        <Card className="bg-warning/10 flex-row items-start gap-3 rounded-[24px] p-4">
          <Ionicons name="refresh-outline" size={22} color={colors.warning} />
          <View className="flex-1 gap-1">
            <Text className="text-sm font-bold text-foreground">
              Replacing a submission
            </Text>
            <Text className="text-xs leading-5 text-muted-foreground">
              Your new files will replace the previous submission and create a
              new attempt.
            </Text>
          </View>
        </Card>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-lg font-bold text-foreground">
            Select your files
          </Text>
          <Text className="text-xs leading-5 text-muted-foreground">
            Accepted: {acceptsDocuments ? "PDF, DOC, DOCX" : ""}
            {acceptsDocuments && acceptsImages ? " and " : ""}
            {acceptsImages ? "JPG, PNG" : ""}. This assignment accepts{" "}
            {assignment.allowMultipleFiles ? "multiple files" : "one file"}.
          </Text>
        </View>

        <View className="flex-row gap-3">
          {acceptsDocuments && (
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => addAttachment("document")}
              icon={
                <Ionicons
                  name="document-attach-outline"
                  size={18}
                  color={colors.foreground}
                />
              }
            >
              Document
            </Button>
          )}
          {acceptsImages && (
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => addAttachment("image")}
              icon={
                <Ionicons
                  name="image-outline"
                  size={18}
                  color={colors.foreground}
                />
              }
            >
              Image
            </Button>
          )}
        </View>

        {attachments.length ? (
          <View className="gap-3">
            {attachments.map((attachment) => (
              <AttachmentRow
                key={attachment.id}
                attachment={attachment}
                onRemove={() =>
                  setAttachments((current) =>
                    current.filter((item) => item.id !== attachment.id),
                  )
                }
              />
            ))}
          </View>
        ) : (
          <View className="items-center gap-2 rounded-[22px] bg-muted p-6">
            <Ionicons
              name="cloud-upload-outline"
              size={30}
              color={colors["muted-foreground"]}
            />
            <Text className="text-sm text-muted-foreground">
              No files selected yet
            </Text>
          </View>
        )}

        {submitAssignment.error && (
          <Text className="text-sm text-destructive">
            {submitAssignment.error.message}
          </Text>
        )}

        <Button
          onPress={handleSubmit}
          disabled={!attachments.length}
          loading={submitAssignment.isPending}
          icon={
            <Ionicons
              name="checkmark-circle-outline"
              size={19}
              color={colors["primary-foreground"]}
            />
          }
        >
          {assignment.submission ? "Replace submission" : "Submit assignment"}
        </Button>
      </Card>

      <Text className="text-center text-xs leading-5 text-muted-foreground">
        The file buttons use prototype files until native document and camera
        selection are connected.
      </Text>
    </Screen>
  );
}
