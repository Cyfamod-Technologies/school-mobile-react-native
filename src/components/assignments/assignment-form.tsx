import { useEffect, useRef } from "react";
import { Alert, Pressable, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import DateTimeField from "~/components/forms/date-time-field";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { AttachmentRow } from "~/components/assignments/attachment-row";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { SegmentedControl } from "~/components/ui/segmented-control";
import { useThemeColors } from "~/lib/colors";
import { formatTermName } from "~/lib/utils/helpers";
import { assignmentFormSchema } from "~/features/assignments/schemas";
import type {
  AssignmentAttachment,
  AssignmentFormValues,
  TeacherAssignmentContext,
} from "~/features/assignments/types";

const CONTENT_OPTIONS = [
  { label: "Type questions", value: "typed" },
  { label: "Attach files", value: "files" },
];

const SUBMISSION_OPTIONS = [
  { label: "Documents", value: "document" },
  { label: "Images", value: "image" },
  { label: "Both", value: "both" },
];

function SwitchRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const colors = useThemeColors();

  return (
    <View className="flex-row items-center gap-4 rounded-[22px] bg-muted p-4">
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-foreground">{label}</Text>
        <Text className="text-xs leading-5 text-muted-foreground">
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.card}
      />
    </View>
  );
}

export function AssignmentForm({
  contexts,
  defaultValues,
  submitLabel,
  loading,
  onSubmit,
}: {
  contexts: TeacherAssignmentContext[];
  defaultValues: AssignmentFormValues;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (values: AssignmentFormValues) => void;
}) {
  const colors = useThemeColors();
  const previousContextId = useRef(defaultValues.contextId);
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isValid },
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentFormSchema),
    mode: "onChange",
    defaultValues,
  });

  const contextId = watch("contextId");
  const contentType = watch("contentType");
  const attachments = watch("attachments");
  const selectedContext = contexts.find((item) => item.id === contextId);

  useEffect(() => {
    if (previousContextId.current && previousContextId.current !== contextId) {
      setValue("subjectId", "", { shouldValidate: true });
    }
    previousContextId.current = contextId;
  }, [contextId, setValue]);

  const addPrototypeAttachment = (kind: "document" | "image") => {
    if (attachments.length >= 5) {
      Alert.alert("File limit reached", "You can attach up to five files.");
      return;
    }

    const index = attachments.length + 1;
    const attachment: AssignmentAttachment =
      kind === "document"
        ? {
            id: `prototype-document-${Date.now()}`,
            name: `Assignment-document-${index}.pdf`,
            mimeType: "application/pdf",
            sizeBytes: 820_000,
          }
        : {
            id: `prototype-image-${Date.now()}`,
            name: `Assignment-image-${index}.jpg`,
            mimeType: "image/jpeg",
            sizeBytes: 1_240_000,
          };

    setValue("attachments", [...attachments, attachment], {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const removeAttachment = (id: string) => {
    setValue(
      "attachments",
      attachments.filter((item) => item.id !== id),
      { shouldDirty: true, shouldValidate: true },
    );
  };

  return (
    <View className="gap-5">
      <Card className="gap-5 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">Audience</Text>
          <Text className="text-sm text-muted-foreground">
            Choose from the classes and subjects assigned to you.
          </Text>
        </View>
        <SelectField
          control={control}
          name="contextId"
          label="Class"
          placeholder="Select assigned class"
          options={contexts.map((context) => ({
            label: context.label,
            value: context.id,
          }))}
        />
        <SelectField
          control={control}
          name="subjectId"
          label="Subject"
          placeholder="Select subject"
          disabled={!selectedContext}
          options={(selectedContext?.subjects ?? []).map((subject) => ({
            label: subject.name,
            value: subject.id,
          }))}
        />
        {selectedContext && (
          <View className="flex-row items-center gap-3 rounded-[22px] bg-muted p-4">
            <Ionicons
              name="calendar-outline"
              size={20}
              color={colors.primary}
            />
            <View className="flex-1">
              <Text className="text-sm font-semibold text-foreground">
                {selectedContext.session} ·{" "}
                {formatTermName(selectedContext.term)}
              </Text>
              <Text className="text-xs text-muted-foreground">
                {selectedContext.studentCount} students will receive this
                assignment
              </Text>
            </View>
          </View>
        )}
      </Card>

      <Card className="gap-5 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">Assignment</Text>
          <Text className="text-sm text-muted-foreground">
            Add a clear title and the work students need to complete.
          </Text>
        </View>
        <FormField
          control={control}
          name="title"
          label="Assignment title"
          placeholder="e.g. Quadratic equations practice"
        />
        <FormField
          control={control}
          name="description"
          label="Description (optional)"
          placeholder="Add context or general instructions"
          multiline
          numberOfLines={3}
          style={{ minHeight: 72 }}
        />
        <Controller
          control={control}
          name="contentType"
          render={({ field: { value, onChange } }) => (
            <View className="gap-2">
              <Text className="text-sm font-medium text-foreground">
                Assignment content
              </Text>
              <SegmentedControl
                options={CONTENT_OPTIONS}
                value={value}
                onChange={onChange}
              />
            </View>
          )}
        />

        {contentType === "typed" ? (
          <FormField
            control={control}
            name="contentText"
            label="Questions or instructions"
            placeholder="Type the full assignment here..."
            multiline
            numberOfLines={8}
            style={{ minHeight: 150 }}
          />
        ) : (
          <View className="gap-3">
            <View className="flex-row gap-3">
              <Pressable
                onPress={() => addPrototypeAttachment("document")}
                className="flex-1 items-center gap-2 rounded-[22px] border border-dashed border-border p-4 active:opacity-70"
              >
                <Ionicons
                  name="document-attach-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text className="text-xs font-semibold text-foreground">
                  Add document
                </Text>
              </Pressable>
              <Pressable
                onPress={() => addPrototypeAttachment("image")}
                className="flex-1 items-center gap-2 rounded-[22px] border border-dashed border-border p-4 active:opacity-70"
              >
                <Ionicons
                  name="image-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text className="text-xs font-semibold text-foreground">
                  Add image
                </Text>
              </Pressable>
            </View>
            {errors.attachments?.message && (
              <Text className="text-xs text-destructive">
                {errors.attachments.message}
              </Text>
            )}
            {attachments.map((attachment) => (
              <AttachmentRow
                key={attachment.id}
                attachment={attachment}
                onRemove={() => removeAttachment(attachment.id)}
              />
            ))}
          </View>
        )}
      </Card>

      <Card className="gap-5 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">
            Schedule & submission
          </Text>
          <Text className="text-sm text-muted-foreground">
            Set the deadline and how students should submit their work.
          </Text>
        </View>
        <Controller
          control={control}
          name="dueAt"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <DateTimeField
              label="Due date and time"
              value={value}
              onChange={onChange}
              error={error?.message}
              minimumDate={new Date()}
            />
          )}
        />
        <FormField
          control={control}
          name="totalMarks"
          type="number"
          label="Total marks (optional)"
          placeholder="e.g. 20"
        />
        <Controller
          control={control}
          name="submissionType"
          render={({ field: { value, onChange } }) => (
            <View className="gap-2">
              <Text className="text-sm font-medium text-foreground">
                Accepted submission
              </Text>
              <SegmentedControl
                options={SUBMISSION_OPTIONS}
                value={value}
                onChange={onChange}
              />
            </View>
          )}
        />
        <Controller
          control={control}
          name="allowMultipleFiles"
          render={({ field: { value, onChange } }) => (
            <SwitchRow
              label="Allow multiple files"
              description="Students can attach more than one document or image."
              value={value}
              onValueChange={onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="allowLateSubmission"
          render={({ field: { value, onChange } }) => (
            <SwitchRow
              label="Allow late submission"
              description="Work submitted after the deadline will be marked late."
              value={value}
              onValueChange={onChange}
            />
          )}
        />
      </Card>

      <Button
        size="lg"
        loading={loading}
        disabled={!isValid}
        onPress={handleSubmit(onSubmit)}
      >
        {submitLabel}
      </Button>
    </View>
  );
}
