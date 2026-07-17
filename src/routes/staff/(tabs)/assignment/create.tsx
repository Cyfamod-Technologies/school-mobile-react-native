import { Alert, Text, View } from "react-native";
import { addDays, format } from "date-fns";
import { router } from "expo-router";
import { AssignmentForm } from "~/components/assignments/assignment-form";
import { Screen } from "~/components/screen";
import { Skeleton } from "~/components/ui/skeleton";
import {
  useCreateTeacherAssignment,
  useTeacherAssignmentOptions,
} from "~/features/assignments/hooks";
import type { AssignmentFormValues } from "~/features/assignments/types";

const DEFAULT_VALUES: AssignmentFormValues = {
  contextId: "",
  subjectId: "",
  title: "",
  description: "",
  contentType: "typed",
  contentText: "",
  attachments: [],
  dueAt: format(addDays(new Date(), 3), "yyyy-MM-dd HH:mm"),
  totalMarks: "",
  submissionType: "both",
  allowMultipleFiles: true,
  allowLateSubmission: false,
};

export default function CreateAssignmentScreen() {
  const { data: contexts, isLoading } = useTeacherAssignmentOptions();
  const createAssignment = useCreateTeacherAssignment();

  const reviewAssignment = (values: AssignmentFormValues) => {
    const context = contexts?.find((item) => item.id === values.contextId);
    const subject = context?.subjects.find(
      (item) => item.id === values.subjectId,
    );

    Alert.alert(
      "Publish assignment?",
      `${values.title}\n${context?.label ?? "Selected class"} · ${subject?.name ?? "Selected subject"}\nDue ${values.dueAt}`,
      [
        { text: "Keep editing", style: "cancel" },
        {
          text: "Publish",
          onPress: () =>
            createAssignment.mutate(values, {
              onSuccess: (assignment) =>
                router.replace(
                  `/assignment/${assignment.id}` as Parameters<
                    typeof router.replace
                  >[0],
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
      <View className="gap-1">
        <Text className="text-2xl font-bold text-foreground">
          Create assignment
        </Text>
        <Text className="text-sm text-muted-foreground">
          Add the audience, content, deadline, and submission rules.
        </Text>
      </View>

      {isLoading || !contexts ? (
        <>
          <Skeleton className="h-72 rounded-[28px]" />
          <Skeleton className="h-96 rounded-[28px]" />
        </>
      ) : (
        <AssignmentForm
          contexts={contexts}
          defaultValues={DEFAULT_VALUES}
          submitLabel="Review & publish"
          loading={createAssignment.isPending}
          onSubmit={reviewAssignment}
        />
      )}
    </Screen>
  );
}
