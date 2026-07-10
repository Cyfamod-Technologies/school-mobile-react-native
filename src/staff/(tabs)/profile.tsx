import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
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

interface InfoRowProps {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

function InfoRow({ label, value, icon }: InfoRowProps) {
  const colors = useThemeColors();

  return (
    <View className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3">
      <Ionicons name={icon} size={20} color={colors.foreground} />
      <View className="flex-1 gap-0.5">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        <Text className="text-base font-semibold text-foreground">{value}</Text>
      </View>
    </View>
  );
}

function ProfileAvatar({ fullName }: { fullName: string }) {
  return (
    <View className="bg-primary/20 h-28 w-28 items-center justify-center rounded-full border-4 border-card">
      <Text className="text-3xl font-bold text-foreground">
        {getInitials(fullName)}
      </Text>
    </View>
  );
}

function BackButton({ returnTo }: { returnTo?: string }) {
  const colors = useThemeColors();

  const handleBack = () => {
    if (returnTo === "settings") {
      router.replace("/settings" as Parameters<typeof router.replace>[0]);
    } else if (returnTo === "dashboard") {
      router.replace("/" as Parameters<typeof router.replace>[0]);
    } else {
      router.back();
    }
  };

  return (
    <Pressable
      onPress={handleBack}
      className="flex-row items-center gap-1 active:opacity-70"
      accessibilityLabel="Go back"
    >
      <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      <Text className="text-base font-semibold text-foreground">Back</Text>
    </Pressable>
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
          <InfoRow
            label="Full name"
            value={profile.name}
            icon="person-outline"
          />
          <InfoRow label="Email" value={profile.email} icon="mail-outline" />
          <InfoRow label="Phone" value={profile.phone} icon="call-outline" />
          <InfoRow
            label="Gender"
            value={profile.gender ?? "Not specified"}
            icon="person-circle-outline"
          />
          <InfoRow
            label="Address"
            value={profile.address ?? "Not specified"}
            icon="home-outline"
          />
          <InfoRow
            label="Qualifications"
            value={profile.qualifications ?? "Not specified"}
            icon="school-outline"
          />
          <InfoRow
            label="Employment start"
            value={profile.employmentStartDate ?? "Not specified"}
            icon="calendar-outline"
          />
          <InfoRow label="Role" value={profile.role} icon="briefcase-outline" />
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
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <BackButton returnTo={returnTo} />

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
    </Screen>
  );
}
