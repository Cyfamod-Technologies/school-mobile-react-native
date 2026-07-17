import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { LogoutCard } from "~/components/logout-card";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { getInitials } from "~/lib/utils/helpers";
import {
  useGetStaffDashboard,
  useUpdateStaffProfile,
} from "~/features/staff/hooks";
import { DEMO_STAFF_DASHBOARD } from "~/features/staff/demo-data";
import {
  staffProfileSchema,
  type StaffProfileFormValues,
} from "~/features/staff/schemas";
import { useChangePassword } from "~/features/auth/hooks";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "~/features/auth/schemas";

const GENDER_OPTIONS = [
  { label: "Female", value: "Female" },
  { label: "Male", value: "Male" },
];

function ProfileAvatar({ fullName }: { fullName: string }) {
  return (
    <View className="bg-primary/20 h-28 w-28 items-center justify-center rounded-full border-4 border-card">
      <Text className="text-3xl font-bold text-foreground">
        {getInitials(fullName)}
      </Text>
    </View>
  );
}

function PersonalInfoCard() {
  const { data, isLoading } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const profile = dashboard.profile;
  const { mutate: updateProfile, isPending } = useUpdateStaffProfile();
  const [isEditing, setIsEditing] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isValid },
  } = useForm<StaffProfileFormValues>({
    resolver: zodResolver(staffProfileSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      gender: "",
      qualifications: "",
      employmentStartDate: "",
    },
  });

  useEffect(() => {
    reset({
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      address: profile.address,
      gender: profile.gender ?? "",
      qualifications: profile.qualifications ?? "",
      employmentStartDate: profile.employmentStartDate ?? "",
    });
  }, [profile, reset]);

  const onSave = (values: StaffProfileFormValues) => {
    updateProfile({ ...values, role: profile.role });
    setIsEditing(false);
  };

  const handleCancel = () => {
    reset();
    setIsEditing(false);
  };

  if (isLoading) {
    return (
      <Card className="gap-3 rounded-[28px] p-5">
        <Skeleton className="h-6 rounded-lg" />
        <Skeleton className="h-12 rounded-lg" />
        <Skeleton className="h-12 rounded-lg" />
      </Card>
    );
  }

  return (
    <Card className="gap-4 rounded-[28px] p-5">
      <View className="flex-row items-center justify-between">
        <Text className="text-xl font-bold text-foreground">Personal info</Text>
        <Pressable
          onPress={isEditing ? handleCancel : () => setIsEditing(true)}
          className="rounded-full bg-muted px-4 py-2"
        >
          <Text className="text-sm font-bold text-foreground">
            {isEditing ? "Cancel" : "Edit"}
          </Text>
        </Pressable>
      </View>

      {isEditing ? (
        <View className="gap-4">
          <FormField
            control={control}
            name="name"
            label="Full name"
            type="text"
          />
          <FormField
            control={control}
            name="email"
            label="Email"
            type="email"
          />
          <FormField
            control={control}
            name="phone"
            label="Phone"
            type="phone"
          />
          <SelectField
            control={control}
            name="gender"
            label="Gender"
            options={GENDER_OPTIONS}
          />
          <FormField
            control={control}
            name="address"
            label="Address"
            type="text"
            multiline
          />
          <FormField
            control={control}
            name="qualifications"
            label="Qualifications"
            type="text"
          />
          <FormField
            control={control}
            name="employmentStartDate"
            label="Employment Start Date"
            type="text"
            placeholder="YYYY-MM-DD"
          />
          <Button
            onPress={handleSubmit(onSave)}
            disabled={!isValid}
            loading={isPending}
            className="bg-foreground"
            textClassName="text-background"
          >
            Save Changes
          </Button>
        </View>
      ) : (
        <View className="gap-3">
          <ProfileInfoRow
            label="Full name"
            value={profile.name}
            icon="person-outline"
          />
          <ProfileInfoRow
            label="Email"
            value={profile.email}
            icon="mail-outline"
          />
          <ProfileInfoRow
            label="Phone"
            value={profile.phone}
            icon="call-outline"
          />
          <ProfileInfoRow
            label="Gender"
            value={profile.gender}
            icon="person-circle-outline"
          />
          <ProfileInfoRow
            label="Address"
            value={profile.address}
            icon="home-outline"
          />
          <ProfileInfoRow
            label="Qualifications"
            value={profile.qualifications}
            icon="school-outline"
          />
          <ProfileInfoRow
            label="Employment start"
            value={profile.employmentStartDate}
            icon="calendar-outline"
          />
          <ProfileInfoRow
            label="Role"
            value={profile.role}
            icon="briefcase-outline"
          />
        </View>
      )}
    </Card>
  );
}

function ChangePasswordCard() {
  const { mutate: changePassword, isPending } = useChangePassword();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isValid },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onChange",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const onSubmit = (values: ChangePasswordFormValues) => {
    changePassword(
      {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      },
      { onSuccess: () => reset() },
    );
  };

  return (
    <Card className="gap-4 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">Change password</Text>

      <FormField
        control={control}
        name="currentPassword"
        label="Current password"
        type="password"
      />
      <FormField
        control={control}
        name="newPassword"
        label="New password"
        type="password"
      />
      <FormField
        control={control}
        name="confirmNewPassword"
        label="Confirm new password"
        type="password"
      />

      <Button
        onPress={handleSubmit(onSubmit)}
        disabled={!isValid}
        loading={isPending}
        className="bg-foreground"
        textClassName="text-background"
      >
        Update Password
      </Button>
    </Card>
  );
}

export default function StaffProfileScreen() {
  const { data } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const profile = dashboard.profile;

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <BackButton returnTo="dashboard" />

      <View className="items-center gap-4">
        <ProfileAvatar fullName={profile.name} />
        <View className="items-center">
          <Text className="text-xl font-bold text-foreground">
            {profile.name}
          </Text>
          <Text className="text-sm text-muted-foreground">{profile.email}</Text>
        </View>
      </View>

      <PersonalInfoCard />
      <ChangePasswordCard />
      <LogoutCard />
    </Screen>
  );
}
