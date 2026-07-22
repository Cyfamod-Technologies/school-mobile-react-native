import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "~/components/ui/button";
import { FormField } from "~/components/forms/form-field";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { BottomSheetModal } from "~/components/ui/bottom-sheet-modal";
import { useUpdateParent } from "~/features/staff-students/hooks";
import {
  guardianInfoSchema,
  type GuardianInfoFormValues,
} from "~/features/staff-students/schemas";
import type { StaffStudentDetail } from "~/features/staff-students/types";

interface GuardianSheetProps {
  student: StaffStudentDetail;
  visible: boolean;
  onClose: () => void;
}

function guardianToForm(student: StaffStudentDetail): GuardianInfoFormValues {
  return {
    firstName: student.parentFirstName ?? "",
    lastName: student.parentLastName ?? "",
    phone: student.parentPhone ?? student.guardianPhone ?? "",
    email: student.parentEmail ?? "",
  };
}

/**
 * Guardian contact info — a separate entity (the `parents` table) with its own
 * endpoint (`PUT /parents/{parent}`), so it lives in its own sheet independent
 * of the student information form.
 */
export function GuardianSheet({
  student,
  visible,
  onClose,
}: GuardianSheetProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { control, handleSubmit, reset } = useForm<GuardianInfoFormValues>({
    resolver: zodResolver(guardianInfoSchema),
    defaultValues: guardianToForm(student),
  });
  const updateParent = useUpdateParent(student.id, student.parentId);
  const hasGuardian = Boolean(student.parentId);

  useEffect(() => {
    reset(guardianToForm(student));
  }, [student, reset]);

  useEffect(() => {
    if (!visible) setIsEditing(false);
  }, [visible]);

  const handleClose = () => {
    reset(guardianToForm(student));
    setIsEditing(false);
    onClose();
  };

  const handleCancel = () => {
    reset(guardianToForm(student));
    setIsEditing(false);
  };

  const onSave = handleSubmit((data) => {
    updateParent.mutate(data, { onSuccess: () => setIsEditing(false) });
  });

  return (
    <BottomSheetModal
      visible={visible}
      title="Guardian"
      description="Parent or guardian contact information."
      onClose={handleClose}
      footer={
        !hasGuardian ? null : isEditing ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={handleCancel}
              disabled={updateParent.isPending}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onPress={onSave}
              loading={updateParent.isPending}
            >
              Save changes
            </Button>
          </View>
        ) : (
          <Button onPress={() => setIsEditing(true)}>Edit</Button>
        )
      }
    >
      {!hasGuardian ? (
        <Text className="text-sm text-muted-foreground">
          No guardian is linked to this student.
        </Text>
      ) : isEditing ? (
        <View className="gap-3">
          <FormField control={control} name="firstName" label="First name" />
          <FormField control={control} name="lastName" label="Last name" />
          <FormField
            control={control}
            name="phone"
            label="Phone"
            type="phone"
          />
          <FormField
            control={control}
            name="email"
            label="Email"
            type="email"
          />
        </View>
      ) : (
        <View className="gap-3">
          <ProfileInfoRow
            label="Name"
            value={
              [student.parentFirstName, student.parentLastName]
                .filter(Boolean)
                .join(" ") || student.guardianName
            }
            icon="person-outline"
            emptyLabel="Not linked"
          />
          <ProfileInfoRow
            label="Phone"
            value={student.parentPhone ?? student.guardianPhone}
            icon="call-outline"
          />
          <ProfileInfoRow
            label="Email"
            value={student.parentEmail}
            icon="mail-outline"
          />
        </View>
      )}
    </BottomSheetModal>
  );
}
