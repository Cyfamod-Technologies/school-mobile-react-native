import { useEffect } from "react";
import { View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField } from "~/components/forms/form-field";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { EditableSheet } from ".";
import {
  attendanceSummarySchema,
  type AttendanceSummaryFormValues,
} from "~/features/staff-students/schemas";
import type { StaffStudentDetail } from "~/features/staff-students/types";

function summaryToForm(
  summary?: StaffStudentDetail["attendanceSummary"],
): AttendanceSummaryFormValues {
  return {
    presentCount: summary ? String(summary.presentCount) : "",
    absentCount: summary ? String(summary.absentCount) : "",
  };
}

export default function AttendanceSheet({
  visible,
  summary,
  onClose,
}: {
  visible: boolean;
  summary?: StaffStudentDetail["attendanceSummary"];
  onClose: () => void;
}) {
  const { control, watch, reset } = useForm<AttendanceSummaryFormValues>({
    resolver: zodResolver(attendanceSummarySchema),
    mode: "onChange",
    defaultValues: summaryToForm(summary),
  });
  const values = watch();

  useEffect(() => {
    reset(summaryToForm(summary));
  }, [summary, reset]);

  return (
    <EditableSheet
      visible={visible}
      title="Attendance"
      description="Recorded and manual attendance for this student."
      onClose={onClose}
      editChildren={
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
      }
    >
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
    </EditableSheet>
  );
}
