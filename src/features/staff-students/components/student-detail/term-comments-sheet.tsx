import { useState, useEffect } from "react";
import { Text, View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField } from "~/components/forms/form-field";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { Modal } from "~/components/ui/modal";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useGetResultPageSettings } from "~/features/school/hooks";
import { useGetTermSummary } from "~/features/staff-students/hooks";
import { useUpdateTermSummary } from "~/features/staff-students/hooks";
import {
  termCommentsSchema,
  type TermCommentsFormValues,
} from "~/features/staff-students/schemas";

export default function TermCommentsSheet({
  visible,
  studentId,
  currentSessionId,
  currentTermId,
  onClose,
}: {
  visible: boolean;
  studentId: string;
  currentSessionId?: string;
  currentTermId?: string;
  onClose: () => void;
}) {
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const {
    control,
    watch,
    reset,
    formState: { isDirty },
  } = useForm<TermCommentsFormValues>({
    resolver: zodResolver(termCommentsSchema),
    defaultValues: { classTeacherComment: "", principalComment: "" },
  });
  const { classTeacherComment, principalComment } = watch();

  // const { data: sessions } = useSessions();
  // const { data: terms } = useTerms(sessionId);

  // `comment_mode` is a school-wide toggle (`/settings/result-page`): "range"
  // means comments are auto-derived from the grading scale and read-only
  // here; "manual" means staff type them directly.
  const { data: resultPageSettings } = useGetResultPageSettings(visible);
  const isAutomaticMode = resultPageSettings?.commentMode === "range";

  const { data: termSummary, isLoading: isLoadingSummary } = useGetTermSummary(
    { studentId, sessionId, termId },
    visible && !!sessionId && !!termId,
  );
  const { mutateAsync: saveTermSummary, isPending: isSaving } =
    useUpdateTermSummary();

  // Default to the student's current session/term whenever the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setSessionId(currentSessionId ?? "");
    setTermId(currentTermId ?? "");
  }, [visible, currentSessionId, currentTermId]);

  // Sync the form draft whenever a (session, term) pair's summary loads.
  useEffect(() => {
    if (!termSummary) return;
    reset({
      classTeacherComment: termSummary.classTeacherComment,
      principalComment: termSummary.principalComment,
    });
  }, [termSummary, reset]);

  const handleClose = () => {
    setSessionId("");
    setTermId("");
    reset({ classTeacherComment: "", principalComment: "" });
    onClose();
  };

  const canSave = !isAutomaticMode && !!sessionId && !!termId && isDirty;

  const handleSave = () => {
    if (!canSave) return;
    // `useUpdateTermSummary`'s own onError already surfaces failures via
    // toast — this catch only exists to prevent an unhandled promise
    // rejection since mutateAsync rethrows after that.
    saveTermSummary({
      studentId,
      sessionId,
      termId,
      classTeacherComment,
      principalComment,
    }).catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      title="Term comments"
      description="Class teacher and principal comments for the selected term."
      onClose={handleClose}
      footer={
        isAutomaticMode ? undefined : (
          <Button disabled={!canSave} loading={isSaving} onPress={handleSave}>
            Save comments
          </Button>
        )
      }
    >
      {/* <View className="gap-3">
          <Select
            label="Session"
            value={sessionId}
            onValueChange={(value) => {
              setSessionId(value);
              setTermId("");
            }}
            options={toOptions(sessions)}
            placeholder="Select session"
          />
          <Select
            label="Term"
            value={termId}
            onValueChange={setTermId}
            options={toOptions(terms)}
            placeholder="Select term"
            disabled={!sessionId}
          />
        </View> */}

      {!sessionId || !termId ? (
        <ProfileInfoRow
          label="Term comments"
          value=""
          icon="chatbubbles-outline"
          emptyLabel="Select a session and term to view comments"
        />
      ) : isLoadingSummary ? (
        <View className="gap-3">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </View>
      ) : (
        <View className="gap-3">
          <FormField
            control={control}
            name="classTeacherComment"
            label="Class teacher's comment"
            placeholder="Add class teacher comment"
            multiline
            editable={!isAutomaticMode}
          />
          <FormField
            control={control}
            name="principalComment"
            label="Principal's comment"
            placeholder="Add principal comment"
            multiline
            editable={!isAutomaticMode}
          />
          {isAutomaticMode && (
            <View className="bg-primary/10 rounded-2xl px-4 py-3">
              <Text className="text-xs text-primary">
                Automatic comment mode is active. These comments are generated
                from the student&apos;s average score and cannot be edited here.
              </Text>
            </View>
          )}
        </View>
      )}
    </Modal>
  );
}
