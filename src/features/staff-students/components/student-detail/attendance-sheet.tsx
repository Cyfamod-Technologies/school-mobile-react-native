import { useState } from "react";
import { View } from "react-native";
import { Input } from "~/components/ui/input";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { EditableSheet } from ".";
import type { StaffStudentDetail } from "~/features/staff-students/types";

export default function AttendanceSheet({
  visible,
  summary,
  onClose,
}: {
  visible: boolean;
  summary?: StaffStudentDetail["attendanceSummary"];
  onClose: () => void;
}) {
  const [presentCount, setPresentCount] = useState(
    summary ? String(summary.presentCount) : "",
  );
  const [absentCount, setAbsentCount] = useState(
    summary ? String(summary.absentCount) : "",
  );

  return (
    <EditableSheet
      visible={visible}
      title="Attendance"
      description="Recorded and manual attendance for this student."
      onClose={onClose}
      editChildren={
        <View className="gap-3">
          <Input
            label="Days present"
            value={presentCount}
            onChangeText={setPresentCount}
            keyboardType="numeric"
            placeholder="0"
          />
          <Input
            label="Days absent"
            value={absentCount}
            onChangeText={setAbsentCount}
            keyboardType="numeric"
            placeholder="0"
          />
        </View>
      }
    >
      <ProfileInfoRow
        label="Days present"
        value={presentCount}
        icon="checkmark-done-outline"
      />
      <ProfileInfoRow
        label="Days absent"
        value={absentCount}
        icon="close-circle-outline"
      />
    </EditableSheet>
  );
}
