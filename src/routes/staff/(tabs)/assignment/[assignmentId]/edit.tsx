import { Text, View } from "react-native";
import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import { AssignmentForm } from "~/components/assignments/assignment-form";
import { Card } from "~/components/ui/card";
import { Screen } from "~/components/screen";
import { Skeleton } from "~/components/ui/skeleton";
import {
  useTeacherAssignment,
  useTeacherAssignmentOptions,
  useUpdateTeacherAssignment,
} from "~/features/assignments/hooks";
import type { AssignmentFormValues } from "~/features/assignments/types";

export default function EditAssignmentScreen() {
  const { assignmentId = "" } = useLocalSearchParams<{
    assignmentId: string;
  }>();
  const { data: assignment, isLoading: assignmentLoading } =
    useTeacherAssignment(assignmentId);
  const { data: contexts, isLoading: optionsLoading } =
    useTeacherAssignmentOptions();
  const updateAssignment = useUpdateTeacherAssignment(assignmentId);

  if (assignmentLoading || optionsLoading) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Skeleton className="h-72 rounded-[28px]" />
        <Skeleton className="h-96 rounded-[28px]" />
      </Screen>
    );
  }

  if (!assignment || !contexts) {
    return (
      <Screen variant="detail" className="bg-muted">
        <Card className="rounded-[28px] p-6">
          <Text className="text-center text-sm text-muted-foreground">
            This assignment is no longer available.
          </Text>
        </Card>
      </Screen>
    );
  }

  const defaultValues: AssignmentFormValues = {
    contextId: assignment.context.id,
    subjectId: assignment.subject.id,
    title: assignment.title,
    description: assignment.description ?? "",
    contentType: assignment.contentType,
    contentText: assignment.contentText ?? "",
    attachments: assignment.attachments,
    dueAt: format(new Date(assignment.dueAt), "yyyy-MM-dd HH:mm"),
    totalMarks:
      assignment.totalMarks !== undefined ? String(assignment.totalMarks) : "",
    submissionType: assignment.submissionType,
    allowMultipleFiles: assignment.allowMultipleFiles,
    allowLateSubmission: assignment.allowLateSubmission,
  };

  return (
    <Screen
      variant="detail"
      className="bg-muted"
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
    >
      <View className="gap-1">
        <Text className="text-2xl font-bold text-foreground">
          Edit assignment
        </Text>
        <Text className="text-sm text-muted-foreground">
          Changes are visible to students as soon as you save.
        </Text>
      </View>
      <AssignmentForm
        contexts={contexts}
        defaultValues={defaultValues}
        submitLabel="Save changes"
        loading={updateAssignment.isPending}
        onSubmit={(values) =>
          updateAssignment.mutate(values, {
            onSuccess: () => router.back(),
          })
        }
      />
    </Screen>
  );
}
