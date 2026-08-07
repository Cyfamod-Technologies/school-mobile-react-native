import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { LogoutCard } from "~/components/logout-card";
import { PrivacyPolicyCard } from "~/components/privacy-policy-card";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
// Only used by the commented-out Employment Start Date field below.
// import { DateField } from "~/components/forms/date-field";
import { AlertModal } from "~/components/ui/alert-modal";
import { Modal } from "~/components/ui/modal";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useProfileEditStore } from "~/lib/stores/profile-edit-store";
import { capitalize, getInitials, plainText } from "~/lib/utils/helpers";
import {
  useGetStaffDashboard,
  useIsAdmin,
  useUpdateSchoolMedia,
  useUpdateStaffProfile,
} from "~/features/staff/hooks";
import { DEMO_STAFF_DASHBOARD } from "~/features/staff/demo-data";
import {
  adminSchoolProfileSchema,
  type AdminSchoolProfileFormValues,
  staffProfileSchema,
  type StaffProfileFormValues,
} from "~/features/staff/schemas";
import type { SchoolMediaKind } from "~/features/staff/types";
import {
  useGetResultPageSettings,
  useUpdateResultPageSettings,
} from "~/features/school/hooks";
import { useChangePassword } from "~/features/auth/hooks";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "~/features/auth/schemas";

const GENDER_OPTIONS = [
  { label: "Female", value: "female" },
  { label: "Male", value: "male" },
];

function ProfileAvatar({
  fullName,
  imageUrl,
  onPress,
  isUploading,
}: {
  fullName: string;
  imageUrl?: string;
  onPress?: () => void;
  isUploading?: boolean;
}) {
  const colors = useThemeColors();

  return (
    <View>
      <View className="h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-primary/20">
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            className="h-full w-full"
            resizeMode="cover"
          />
        ) : (
          <Text className="text-3xl font-bold text-foreground">
            {getInitials(fullName)}
          </Text>
        )}
      </View>
      {onPress && (
        <Pressable
          onPress={onPress}
          disabled={isUploading}
          className="absolute bottom-0 right-0 h-11 w-11 items-center justify-center rounded-2xl bg-card"
          style={cardShadow}
          accessibilityLabel="Choose profile image"
        >
          {isUploading ? (
            <ActivityIndicator size="small" color={colors.foreground} />
          ) : (
            <Ionicons
              name="camera-outline"
              size={21}
              color={colors.foreground}
            />
          )}
        </Pressable>
      )}
    </View>
  );
}

function SchoolMediaPreview({
  label,
  imageUrl,
  emptyLabel,
  onUpload,
  isUploading,
}: {
  label: string;
  imageUrl?: string | null;
  emptyLabel: string;
  onUpload: () => void;
  isUploading?: boolean;
}) {
  const colors = useThemeColors();
  const uri = imageUrl?.trim();

  return (
    <View className="gap-2 rounded-3xl bg-muted px-4 py-3">
      <View className="flex-row items-center gap-2">
        <Pressable
          onPress={onUpload}
          disabled={isUploading}
          className="h-8 w-8 items-center justify-center rounded-xl bg-card active:opacity-70 disabled:opacity-50"
          accessibilityRole="button"
          accessibilityLabel={`Upload ${label.toLowerCase()}`}
        >
          {isUploading ? (
            <ActivityIndicator size="small" color={colors.foreground} />
          ) : (
            <Ionicons
              name="cloud-upload-outline"
              size={16}
              color={colors.foreground}
            />
          )}
        </Pressable>
        <Text className="text-xs text-muted-foreground">{label}</Text>
      </View>
      {uri ? (
        <View className="h-28 items-center justify-center overflow-hidden rounded-2xl bg-card">
          <Image
            source={{ uri }}
            className="h-full w-full"
            resizeMode="contain"
            accessibilityLabel={label}
          />
        </View>
      ) : (
        <View className="self-start rounded-full bg-card px-2.5 py-1">
          <Text className="text-xs font-semibold text-muted-foreground">
            {emptyLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

function SkillScopeRow({
  label,
  checked,
  onCheckedChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3 active:opacity-70 disabled:opacity-50"
      onPress={() => onCheckedChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
    >
      <Checkbox checked={checked} onCheckedChange={onCheckedChange} />
      <Text className="flex-1 text-sm font-semibold text-foreground">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Admin-only toggle for whether students must enter a result PIN to
 * download their result PDF (`GET/PUT /settings/result-page`'s
 * `require_pin_for_pdf_download`). Saves immediately on toggle — this is a
 * standalone school setting, not part of the "Edit School Profile" form
 * above, which posts to a different endpoint (`PUT /staff/me`).
 */
function ResultSettingsCard() {
  const { data: settings, isLoading } = useGetResultPageSettings();
  const { mutate: updateSettings, isPending } = useUpdateResultPageSettings();

  if (isLoading) {
    return (
      <Card className="gap-3 rounded-[28px] p-5">
        <Skeleton className="h-6 rounded-lg" />
        <Skeleton className="h-12 rounded-lg" />
      </Card>
    );
  }

  const requirePin = settings?.requirePinForPdfDownload ?? true;

  return (
    <Card className="gap-4 rounded-[28px] p-5">
      <View className="gap-1">
        <Text className="text-xl font-bold text-foreground">
          Result settings
        </Text>
        <Text className="text-sm text-muted-foreground">
          Controls how students access their result PDFs from the app.
        </Text>
      </View>
      <SkillScopeRow
        label="Require PIN to download result PDF"
        checked={requirePin}
        disabled={isPending}
        onCheckedChange={(checked) =>
          updateSettings({ requirePinForPdfDownload: checked })
        }
      />
    </Card>
  );
}

function AdminSchoolProfileCard() {
  const { data, isLoading } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const profile = dashboard.profile;
  const { mutate: updateProfile, isPending } = useUpdateStaffProfile();
  const {
    mutate: updateSchoolMedia,
    isPending: isUploadingMedia,
    variables: uploadingMedia,
  } = useUpdateSchoolMedia();
  const [pendingMedia, setPendingMedia] = useState<
    Partial<Record<SchoolMediaKind, string>>
  >({});

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { isValid, isDirty },
  } = useForm<AdminSchoolProfileFormValues>({
    resolver: zodResolver(adminSchoolProfileSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      schoolName: "",
      email: "",
      phone: "",
      address: "",
      studentPortalLink: "",
      schoolDaysInTerm: "",
      separateSkillCategoriesByClass: false,
      separateSkillsByClass: false,
    },
  });

  const resetToProfile = () => {
    reset({
      name: profile.name,
      schoolName: profile.schoolName || profile.name,
      email: profile.email,
      phone: profile.phone,
      address: profile.address,
      studentPortalLink: profile.studentPortalLink ?? "",
      schoolDaysInTerm: profile.schoolDaysInTerm ?? "",
      separateSkillCategoriesByClass:
        profile.separateSkillCategoriesByClass ?? false,
      separateSkillsByClass: profile.separateSkillsByClass ?? false,
    });
  };

  useEffect(() => {
    resetToProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const setHasUnsavedChanges = useProfileEditStore(
    (s) => s.setHasUnsavedChanges,
  );
  const discardSignal = useProfileEditStore((s) => s.discardSignal);
  const discardSignalRef = useRef(discardSignal);

  useEffect(() => {
    setHasUnsavedChanges(isDirty);
  }, [isDirty, setHasUnsavedChanges]);

  useEffect(() => {
    return () => setHasUnsavedChanges(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (discardSignal !== discardSignalRef.current) {
      discardSignalRef.current = discardSignal;
      resetToProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discardSignal]);

  const onSave = (values: AdminSchoolProfileFormValues) => {
    updateProfile({
      ...profile,
      name: values.name,
      schoolName: values.schoolName,
      // Not `values.email` — the field is read-only, so the profile's own
      // value is the authority regardless of what the form is holding.
      email: profile.email,
      phone: values.phone,
      address: values.address,
      studentPortalLink: values.studentPortalLink,
      schoolDaysInTerm: values.schoolDaysInTerm,
      separateSkillCategoriesByClass: values.separateSkillCategoriesByClass,
      separateSkillsByClass: values.separateSkillsByClass,
    });
  };

  const pickSchoolMedia = async (kind: SchoolMediaKind) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow photo access to update school media.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      quality: 0.85,
      mediaTypes: ["images"],
    });

    if (result.canceled || !result.assets[0]?.uri) return;

    const uri = result.assets[0].uri;
    setPendingMedia((current) => ({ ...current, [kind]: uri }));
    updateSchoolMedia(
      { kind, uri },
      {
        onSuccess: () => {
          setPendingMedia((current) => {
            const next = { ...current };
            delete next[kind];
            return next;
          });
        },
        onError: () => {
          setPendingMedia((current) => {
            const next = { ...current };
            delete next[kind];
            return next;
          });
        },
      },
    );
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
    <Card className="gap-5 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">
        Edit School Profile
      </Text>

      <View className="gap-4">
        <FormField
          control={control}
          name="name"
          label="Admin name"
          type="text"
        />
        <FormField
          control={control}
          name="schoolName"
          label="School name"
          type="text"
        />
        {/* Read-only: the email identifies the account for sign-in, so it is
            shown for reference but cannot be edited here. The form still holds
            the value from `resetToProfile`, and `onSave` sends `profile.email`
            outright, so it round-trips unchanged. */}
        <ProfileInfoRow
          label="Email"
          value={profile.email}
          icon="mail-outline"
        />
        <FormField control={control} name="phone" label="Phone" type="phone" />
        <FormField
          control={control}
          name="address"
          label="Address"
          type="text"
          multiline
        />
        <FormField
          control={control}
          name="studentPortalLink"
          label="Student portal link"
          type="url"
          hint="This link is shown on result scratch cards."
        />
        <FormField
          control={control}
          name="schoolDaysInTerm"
          label="No. of school days in term"
          type="number"
          hint="If left empty, this will not show on result pages."
        />

        <View className="gap-3">
          <Text className="text-sm font-medium text-foreground">
            School media
          </Text>
          <SchoolMediaPreview
            label="Current logo"
            imageUrl={pendingMedia.logo ?? profile.schoolLogoUrl}
            emptyLabel="No logo uploaded"
            onUpload={() => pickSchoolMedia("logo")}
            isUploading={isUploadingMedia && uploadingMedia?.kind === "logo"}
          />
          <SchoolMediaPreview
            label="Current signature"
            imageUrl={pendingMedia.signature ?? profile.schoolSignatureUrl}
            emptyLabel="No signature uploaded"
            onUpload={() => pickSchoolMedia("signature")}
            isUploading={
              isUploadingMedia && uploadingMedia?.kind === "signature"
            }
          />
        </View>

        <View className="gap-3">
          <View className="gap-1">
            <Text className="text-sm font-medium text-foreground">
              Skill scope
            </Text>
            <Text className="text-xs text-muted-foreground">
              Leave these off to keep categories and skills shared across the
              whole school.
            </Text>
          </View>
          <SkillScopeRow
            label="Separate skill categories by class"
            checked={watch("separateSkillCategoriesByClass")}
            onCheckedChange={(checked) =>
              setValue("separateSkillCategoriesByClass", checked, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
          <SkillScopeRow
            label="Separate skills by class"
            checked={watch("separateSkillsByClass")}
            onCheckedChange={(checked) =>
              setValue("separateSkillsByClass", checked, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </View>

        <Button
          onPress={handleSubmit(onSave)}
          disabled={!isValid}
          loading={isPending}
        >
          Save
        </Button>
      </View>
    </Card>
  );
}

function PersonalInfoCard() {
  const { data, isLoading } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const profile = dashboard.profile;
  const classTeacherClasses = dashboard.classes.filter(
    (staffClass) => staffClass.isClassTeacher,
  );
  const classTeacherClassLabel = classTeacherClasses
    .map((staffClass) =>
      [staffClass.className, staffClass.arm, staffClass.classSection]
        .filter(Boolean)
        .join(" "),
    )
    .join(", ");
  const { mutate: updateProfile, isPending } = useUpdateStaffProfile();
  const [isEditing, setIsEditing] = useState(false);

  const setHasUnsavedChanges = useProfileEditStore(
    (s) => s.setHasUnsavedChanges,
  );
  const discardSignal = useProfileEditStore((s) => s.discardSignal);
  const discardSignalRef = useRef(discardSignal);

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

  useEffect(() => {
    setHasUnsavedChanges(isEditing);
  }, [isEditing, setHasUnsavedChanges]);

  useEffect(() => {
    return () => setHasUnsavedChanges(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancel = () => {
    reset();
    setIsEditing(false);
  };

  useEffect(() => {
    if (discardSignal !== discardSignalRef.current) {
      discardSignalRef.current = discardSignal;
      handleCancel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discardSignal]);

  const onSave = (values: StaffProfileFormValues) => {
    updateProfile(
      // Email is read-only in this form, so it comes from the profile rather
      // than the form values.
      { ...values, email: profile.email, role: profile.role },
      { onSuccess: () => setIsEditing(false) },
    );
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
          {/* Read-only — see the matching note in AdminSchoolProfileCard. */}
          <ProfileInfoRow
            label="Email"
            value={profile.email}
            icon="mail-outline"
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
          {/* Hidden alongside the read-only Employment start row below. The
              form still seeds this from the profile on reset, so the stored
              date round-trips on save rather than being cleared. */}
          {/* <DateField
            control={control}
            name="employmentStartDate"
            label="Employment Start Date"
            dateOnly
          /> */}
          <Button
            onPress={handleSubmit(onSave)}
            disabled={!isValid}
            loading={isPending}
          >
            Save Changes
          </Button>
        </View>
      ) : (
        <View className="gap-3">
          <ProfileInfoRow
            label="Full name"
            value={capitalize(profile.name)}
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
            value={capitalize(profile.gender)}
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
          {/* Employment start isn't wanted on the profile card.
              Kept for when/if it's wanted back. */}
          {/* <ProfileInfoRow
            label="Employment start"
            value={profile.employmentStartDate}
            icon="calendar-outline"
          /> */}
          <ProfileInfoRow
            label="Role"
            value={profile.role}
            icon="briefcase-outline"
          />
          <ProfileInfoRow
            label={
              classTeacherClasses.length > 1
                ? "Class teacher classes"
                : "Class teacher class"
            }
            value={classTeacherClassLabel}
            icon="people-outline"
            emptyLabel="Not assigned as class teacher"
          />
        </View>
      )}
    </Card>
  );
}

function ChangePasswordSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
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
      {
        onSuccess: () => {
          reset();
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      visible={visible}
      title="Change password"
      description="Enter your current password and choose a new one."
      onClose={onClose}
    >
      <View className="gap-4">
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
        >
          Update Password
        </Button>
      </View>
    </Modal>
  );
}

function SecurityCard({ onChangePassword }: { onChangePassword: () => void }) {
  const colors = useThemeColors();

  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">Security</Text>
      <Pressable
        onPress={onChangePassword}
        className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3 active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel="Change password"
      >
        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-card">
          <Ionicons
            name="lock-closed-outline"
            size={19}
            color={colors.foreground}
          />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-foreground">
            Change password
          </Text>
          <Text className="text-sm text-muted-foreground">
            Update the password used to sign in to this account.
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors["muted-foreground"]}
        />
      </Pressable>
    </Card>
  );
}

export default function StaffProfileScreen() {
  const { data } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const profile = dashboard.profile;
  const isAdmin = useIsAdmin();
  const [changePasswordVisible, setChangePasswordVisible] = useState(false);

  const hasUnsavedChanges = useProfileEditStore((s) => s.hasUnsavedChanges);
  const requestDiscard = useProfileEditStore((s) => s.requestDiscard);
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const { mutate: updateProfile, isPending: isUploadingPhoto } =
    useUpdateStaffProfile();
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState<string | undefined>(
    undefined,
  );

  const pickProfilePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow photo access to update your profile image.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
      mediaTypes: ["images"],
    });

    if (result.canceled || !result.assets[0]?.uri) return;

    const uri = result.assets[0].uri;
    setPendingPhotoUrl(uri);
    // Keep showing the locally-picked image after the mutation succeeds —
    // `useUpdateStaffProfile`'s onSuccess only *starts* a background
    // dashboard refetch via invalidateQueries, it doesn't wait for it, so
    // clearing this on success (or onSettled) races that refetch and
    // flashes back to the stale/blank avatar until it resolves. Only clear
    // it on error, so the user can see what failed to save and retry.
    updateProfile(
      { ...profile, photoUrl: uri },
      { onError: () => setPendingPhotoUrl(undefined) },
    );
  };

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      {/* <BackButton
        returnTo="dashboard"
        onBeforeBack={() => {
          if (!hasUnsavedChanges) return true;
          setShowDiscardModal(true);
          return false;
        }}
      /> */}

      <View className="items-center gap-4">
        <ProfileAvatar
          fullName={profile.name}
          imageUrl={pendingPhotoUrl ?? profile.photoUrl}
          onPress={pickProfilePhoto}
          isUploading={isUploadingPhoto}
        />
        <View className="items-center">
          <Text className="text-xl font-bold text-foreground">
            {capitalize(profile.name)}
          </Text>
          {/* Two lines so a bilingual school name shows both scripts. */}
          <Text className="text-sm text-muted-foreground" numberOfLines={2}>
            {isAdmin && profile.schoolName
              ? plainText(profile.schoolName)
              : profile.email}
          </Text>
        </View>
      </View>

      {isAdmin ? <AdminSchoolProfileCard /> : <PersonalInfoCard />}
      {isAdmin && <ResultSettingsCard />}
      <SecurityCard onChangePassword={() => setChangePasswordVisible(true)} />
      <PrivacyPolicyCard />
      <LogoutCard />
      <ChangePasswordSheet
        visible={changePasswordVisible}
        onClose={() => setChangePasswordVisible(false)}
      />

      <AlertModal
        visible={showDiscardModal}
        icon="warning-outline"
        title="Discard changes?"
        description="You have unsaved changes. Leaving now will discard them."
        actionLabel="Discard"
        onAction={() => {
          requestDiscard();
          setShowDiscardModal(false);
          router.replace("/" as Parameters<typeof router.replace>[0]);
        }}
        secondaryLabel="Keep editing"
        onSecondary={() => setShowDiscardModal(false)}
      />
    </Screen>
  );
}
