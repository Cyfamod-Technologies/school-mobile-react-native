import { useEffect, useState } from "react";
import { View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField } from "~/components/forms/form-field";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { Modal } from "~/components/ui/modal";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import {
  useGetTermSummary,
  useUpdateTermSummary,
} from "~/features/staff-students/hooks";
import {
  attendanceSummarySchema,
  type AttendanceSummaryFormValues,
} from "~/features/staff-students/schemas";
import type { TermSummary } from "~/features/staff-students/types";

function summaryToForm(summary?: TermSummary): AttendanceSummaryFormValues {
  return {
    presentCount:
      summary?.daysPresent !== undefined ? String(summary.daysPresent) : "",
    absentCount:
      summary?.daysAbsent !== undefined ? String(summary.daysAbsent) : "",
  };
}

export default function AttendanceSheet({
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
  const [isEditing, setIsEditing] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");

  const {
    control,
    watch,
    reset,
    formState: { isDirty },
  } = useForm<AttendanceSummaryFormValues>({
    resolver: zodResolver(attendanceSummarySchema),
    mode: "onChange",
    defaultValues: { presentCount: "", absentCount: "" },
  });
  const values = watch();

  const { data: termSummary, isLoading: isLoadingSummary } = useGetTermSummary(
    { studentId, sessionId, termId },
    visible && !!sessionId && !!termId,
  );
  const { mutate: saveTermSummary, isPending: isSaving } =
    useUpdateTermSummary();

  // Default to the student's current session/term whenever the sheet opens —
  // same convention TermCommentsSheet uses for the same underlying record.
  useEffect(() => {
    if (!visible) return;
    setSessionId(currentSessionId ?? "");
    setTermId(currentTermId ?? "");
  }, [visible, currentSessionId, currentTermId]);

  // Sync the form draft whenever a (session, term) pair's summary loads.
  useEffect(() => {
    if (!termSummary) return;
    reset(summaryToForm(termSummary));
  }, [termSummary, reset]);

  const handleClose = () => {
    setIsEditing(false);
    onClose();
  };

  const handleCancel = () => {
    reset(summaryToForm(termSummary));
    setIsEditing(false);
  };

  const canSave = !!sessionId && !!termId && isDirty;

  const handleSave = () => {
    if (!canSave) return;
    // classTeacherComment/principalComment are omitted — the backend only
    // updates the fields present in the request, so this leaves any existing
    // comments untouched instead of needing to round-trip them.
    saveTermSummary(
      {
        studentId,
        sessionId,
        termId,
        daysPresent: Number(values.presentCount) || 0,
        daysAbsent: Number(values.absentCount) || 0,
      },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  return (
    <Modal
      visible={visible}
      title="Attendance"
      description="Recorded attendance for this student's current term."
      onClose={handleClose}
      footer={
        !sessionId || !termId ? undefined : isEditing ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={handleCancel}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={!canSave}
              loading={isSaving}
              onPress={handleSave}
            >
              Save changes
            </Button>
          </View>
        ) : (
          <Button onPress={() => setIsEditing(true)}>Edit</Button>
        )
      }
    >
      {!sessionId || !termId ? (
        <ProfileInfoRow
          label="Attendance"
          value=""
          icon="calendar-number-outline"
          emptyLabel="This student has no current session/term set."
        />
      ) : isLoadingSummary ? (
        <View className="gap-3">
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
        </View>
      ) : isEditing ? (
        <View className="gap-3">
          <FormField
            control={control}
            name="presentCount"
            label="Days present"
            type="number"
            placeholder="0"
          />
          <FormField
            control={control}
            name="absentCount"
            label="Days absent"
            type="number"
            placeholder="0"
          />
        </View>
      ) : (
        <View className="gap-3">
          <ProfileInfoRow
            label="Days present"
            value={values.presentCount}
            icon="checkmark-done-outline"
          />
          <ProfileInfoRow
            label="Days absent"
            value={values.absentCount}
            icon="close-circle-outline"
          />
        </View>
      )}
    </Modal>
  );
}
