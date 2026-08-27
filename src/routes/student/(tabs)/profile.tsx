import { useEffect, useRef, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { LogoutCard } from "~/components/logout-card";
import { PrivacyPolicyCard } from "~/components/privacy-policy-card";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { DateField } from "~/components/forms/date-field";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Modal } from "~/components/ui/modal";
import { useThemeColors } from "~/lib/colors";
import { useProfileEditStore } from "~/lib/stores/profile-edit-store";
import { capitalize, formatTermName, getInitials } from "~/lib/utils/helpers";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  useGetStudentDashboard,
  useStudentBloodGroups,
  useStudentCountries,
  useStudentLgas,
  useStudentStates,
  useUpdateStudentParent,
  useUpdateStudentProfile,
} from "~/features/student/hooks";
import { useChangePasswordStudent, useGetProfile } from "~/features/auth/hooks";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "~/features/auth/schemas";
import { isDemoModeEnabled } from "~/lib/config/demo";
import type { StudentProfile } from "~/features/student/types";
import { formatFullName } from "~/features/student/utils";
import {
  editableGuardianInfoSchema,
  editablePersonalInfoSchema,
  type EditableGuardianInfoFormValues,
  type EditablePersonalInfoFormValues,
  type StudentProfileFormValues,
} from "~/features/student/schemas";
import {
  useGetPendingEditRequest,
  useSubmitEditRequest,
} from "~/features/edit-requests/hooks";

const GENDER_OPTIONS = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
];

const EMPTY_PROFILE: StudentProfile = {
  admissionNumber: "",
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  guardianFirstName: "",
  guardianMiddleName: "",
  guardianLastName: "",
  guardianPhone: "",
  session: "",
  term: "",
  class: "",
  classArm: "",
  dateOfBirth: "",
  gender: "",
  nationality: "",
  stateOfOrigin: "",
  lgaOfOrigin: "",
  bloodGroupId: "",
  schoolName: "",
};

const PERSONAL_INFO_KEYS = editablePersonalInfoSchema.keyof().options;
const GUARDIAN_INFO_KEYS = editableGuardianInfoSchema.keyof().options;

function pick<T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[],
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    result[key] = source[key];
  }
  return result;
}

function diffValues<T extends Record<string, unknown>>(
  before: T,
  after: T,
): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (after[key] !== before[key]) {
      changes[key] = after[key];
    }
  }
  return changes;
}

function ChangePasswordSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { mutate: changePassword, isPending } = useChangePasswordStudent();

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

function ProfileAvatar({
  fullName,
  imageUrl,
}: {
  fullName: string;
  imageUrl?: string;
}) {
  return (
    <View className="bg-primary/20 h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-card">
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
  );
}

export default function ProfileScreen() {
  const colors = useThemeColors();
  const { data, isLoading, error, refetch } = useGetStudentDashboard();
  const profile = data?.profile;
  // Derived straight from the query cache rather than mirrored into local
  // state — a mutation's onSuccess only needs to write the confirmed result
  // into the cache (see useUpdateStudentParent/useUpdateStudentProfile) and
  // this updates on its own, with no separate copy that can fall out of sync.
  const currentProfile: StudentProfileFormValues = profile ?? EMPTY_PROFILE;
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [isEditingGuardian, setIsEditingGuardian] = useState(false);
  const [changePasswordVisible, setChangePasswordVisible] = useState(false);

  const setHasUnsavedChanges = useProfileEditStore(
    (s) => s.setHasUnsavedChanges,
  );
  const discardSignal = useProfileEditStore((s) => s.discardSignal);
  const discardSignalRef = useRef(discardSignal);

  const storedRole = useAuthStore((s) => s.role);
  const role = storedRole ?? "student";
  const { data: parentAccount } = useGetProfile(role === "parent");
  const targetAdmissionNumber = profile?.admissionNumber ?? "";
  const { data: pendingRequest } = useGetPendingEditRequest(
    targetAdmissionNumber,
  );
  const { mutate: submitEditRequest, isPending: isSubmittingEdit } =
    useSubmitEditRequest();
  const { mutate: updateProfile, isPending: isUpdatingProfile } =
    useUpdateStudentProfile();
  const { mutate: updateParent, isPending: isUpdatingParent } =
    useUpdateStudentParent();
  const { data: countries } = useStudentCountries();
  const { data: bloodGroups } = useStudentBloodGroups();

  const form = useForm<EditablePersonalInfoFormValues>({
    resolver: zodResolver(editablePersonalInfoSchema),
    mode: "onChange",
    defaultValues: pick(currentProfile, PERSONAL_INFO_KEYS),
  });

  const guardianForm = useForm<EditableGuardianInfoFormValues>({
    resolver: zodResolver(editableGuardianInfoSchema),
    mode: "onChange",
    defaultValues: pick(currentProfile, GUARDIAN_INFO_KEYS),
  });

  const formValues = form.watch();
  const visibleProfile = isEditingPersonal ? formValues : currentProfile;
  // Only the avatar and the heading need the three name columns joined, and
  // only to render them — nothing here is ever written back.
  const displayName = formatFullName(visibleProfile);

  // `nationality` is stored as a plain display name (matching the backend's
  // free-text column), so the selected country's id has to be looked up
  // separately just to scope the state-of-origin list to it.
  const selectedCountryId = (countries ?? []).find(
    (country) => country.name === visibleProfile.nationality,
  )?.id;
  const { data: states } = useStudentStates(selectedCountryId);

  // Same reasoning as `selectedCountryId` — `lga_of_origin` is also a plain
  // free-text backend column, so the id is only needed to scope the LGA
  // lookup to the selected state.
  const selectedStateId = (states ?? []).find(
    (state) => state.name === visibleProfile.stateOfOrigin,
  )?.id;
  const { data: lgas } = useStudentLgas(selectedStateId);

  const nationalityOptions = (countries ?? []).map((country) => ({
    label: country.name,
    value: country.name,
  }));
  const stateOptions = (states ?? []).map((state) => ({
    label: state.name,
    value: state.name,
  }));
  const lgaOptions = (lgas ?? []).map((lga) => ({
    label: lga.name,
    value: lga.name,
  }));
  const bloodGroupOptions = (bloodGroups ?? []).map((group) => ({
    label: group.name,
    value: group.id,
  }));
  const bloodGroupLabel =
    bloodGroupOptions.find(
      (option) => option.value === currentProfile.bloodGroupId,
    )?.label ?? currentProfile.bloodGroupId;

  useEffect(() => {
    if (!profile) return;
    form.reset(pick(profile, PERSONAL_INFO_KEYS));
    guardianForm.reset(pick(profile, GUARDIAN_INFO_KEYS));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  useEffect(() => {
    setHasUnsavedChanges(isEditingPersonal || isEditingGuardian);
  }, [isEditingPersonal, isEditingGuardian, setHasUnsavedChanges]);

  useEffect(() => {
    return () => setHasUnsavedChanges(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancelPersonal = () => {
    form.reset(pick(currentProfile, PERSONAL_INFO_KEYS));
    setIsEditingPersonal(false);
  };

  const handleCancelGuardian = () => {
    guardianForm.reset(pick(currentProfile, GUARDIAN_INFO_KEYS));
    setIsEditingGuardian(false);
  };

  useEffect(() => {
    if (discardSignal !== discardSignalRef.current) {
      discardSignalRef.current = discardSignal;
      handleCancelPersonal();
      handleCancelGuardian();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discardSignal]);

  const pickProfileImage = async () => {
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

    form.setValue("profileImageUrl", result.assets[0].uri, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleSavePersonal = (values: EditablePersonalInfoFormValues) => {
    const changes = diffValues(
      pick(currentProfile, PERSONAL_INFO_KEYS),
      values,
    );
    if (Object.keys(changes).length === 0) {
      setIsEditingPersonal(false);
      return;
    }

    if (isDemoModeEnabled) {
      submitEditRequest(
        { targetAdmissionNumber, requestedBy: role, changes },
        {
          onSuccess: () => {
            form.reset(pick(currentProfile, PERSONAL_INFO_KEYS));
            setIsEditingPersonal(false);
          },
        },
      );
      return;
    }

    updateProfile(
      { current: currentProfile, changes },
      {
        // `useUpdateStudentProfile`'s own onSuccess already writes the
        // confirmed dashboard into the query cache, and the `[profile]`
        // effect above resets both forms once that lands — nothing left to
        // do here but close edit mode.
        onSuccess: () => setIsEditingPersonal(false),
      },
    );
  };

  const handleSaveGuardian = (values: EditableGuardianInfoFormValues) => {
    const changes = diffValues(
      pick(currentProfile, GUARDIAN_INFO_KEYS),
      values,
    );
    if (Object.keys(changes).length === 0) {
      setIsEditingGuardian(false);
      return;
    }

    if (isDemoModeEnabled) {
      submitEditRequest(
        { targetAdmissionNumber, requestedBy: role, changes },
        {
          onSuccess: () => {
            guardianForm.reset(pick(currentProfile, GUARDIAN_INFO_KEYS));
            setIsEditingGuardian(false);
          },
        },
      );
      return;
    }

    // Guardian details live on the parent record, not the student record —
    // `updateProfile`/`POST /student/profile/update` silently ignores these
    // fields, so this must go through the dedicated parent endpoint instead.
    updateParent(
      {
        firstName: values.guardianFirstName,
        middleName: values.guardianMiddleName || undefined,
        lastName: values.guardianLastName,
        phone: values.guardianPhone,
        email: values.email || undefined,
      },
      {
        // `useUpdateStudentParent`'s own onSuccess already writes the
        // confirmed guardian details into the dashboard query cache, and the
        // `[profile]` effect above resets the form once that lands —
        // nothing left to do here but close edit mode.
        onSuccess: () => setIsEditingGuardian(false),
      },
    );
  };

  if (!storedRole) {
    return (
      <Screen className="bg-muted">
        <Card className="rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            Loading profile…
          </Text>
        </Card>
      </Screen>
    );
  }

  if (role === "parent" && !isDemoModeEnabled) {
    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
        className="bg-muted"
      >
        <View className="gap-1">
          <Text className="text-3xl font-bold text-foreground">Profile</Text>
          <Text className="text-sm text-muted-foreground">
            Your parent account is connected.
          </Text>
        </View>
        <Card className="gap-3 rounded-[28px] p-5">
          <ProfileInfoRow
            label="Parent name"
            value={parentAccount?.full_name || parentAccount?.name || "Parent"}
            icon="person-outline"
          />
          <ProfileInfoRow
            label="Email"
            value={parentAccount?.email}
            icon="mail-outline"
          />
        </Card>
        <Card className="gap-2 rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            Child profiles are not available yet
          </Text>
          <Text className="text-sm text-muted-foreground">
            The server can authenticate your parent account, but it does not yet
            provide a parent-scoped list of linked children or their profiles.
          </Text>
        </Card>
        <PrivacyPolicyCard />
        <LogoutCard />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
        className="bg-muted"
      >
        <Card className="gap-3 rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            {isLoading ? "Loading profile…" : "Could not load profile"}
          </Text>
          {!isLoading && (
            <>
              <Text className="text-sm text-muted-foreground">
                {error?.message || "Please try again."}
              </Text>
              <Button onPress={() => refetch()}>Try again</Button>
            </>
          )}
        </Card>
        {!isLoading && <PrivacyPolicyCard />}
        {!isLoading && <LogoutCard />}
      </Screen>
    );
  }

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="flex-col items-center gap-4 p-3">
        <View>
          <ProfileAvatar
            fullName={displayName}
            imageUrl={visibleProfile.profileImageUrl}
          />
          {isEditingPersonal && (
            <Pressable
              onPress={pickProfileImage}
              className="absolute bottom-0 right-0 h-11 w-11 items-center justify-center rounded-2xl bg-card"
              style={cardShadow}
              accessibilityLabel="Choose profile image"
            >
              <Ionicons
                name="camera-outline"
                size={21}
                color={colors.foreground}
              />
            </Pressable>
          )}
        </View>
        {/* Not `flex-1`: this column's height comes from its children, so a
            child with `flex-basis: 0` has no leftover space to grow into and
            collapses to zero height — the name and admission number render but
            stay clipped until some later re-layout happens to reveal them. */}
        <View className="items-center gap-0.5">
          <Text className="text-xl font-bold text-foreground">
            {displayName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {currentProfile.admissionNumber}
          </Text>
        </View>
      </View>

      {isDemoModeEnabled &&
        pendingRequest &&
        !isEditingPersonal &&
        !isEditingGuardian && (
          <View
            className="border-primary/30 bg-primary/10 flex-row items-center gap-3 rounded-[28px] border p-4"
            style={cardShadow}
          >
            <View className="bg-primary/20 h-10 w-10 items-center justify-center rounded-2xl">
              <Ionicons name="time-outline" size={20} color={colors.primary} />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="text-sm font-bold text-foreground">
                Awaiting admin approval
              </Text>
              <Text className="text-xs text-muted-foreground">
                Your submitted changes will take effect once an admin reviews
                and approves them.
              </Text>
            </View>
          </View>
        )}

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 gap-1">
            <Text className="text-xl font-bold text-foreground">
              Personal info
            </Text>
            <Text className="text-sm text-muted-foreground">
              Complete this before you can view your results.
            </Text>
          </View>
          <Pressable
            onPress={
              isEditingPersonal
                ? handleCancelPersonal
                : () => setIsEditingPersonal(true)
            }
            disabled={
              !isEditingPersonal && isDemoModeEnabled && !!pendingRequest
            }
            className="rounded-full bg-muted px-4 py-2 disabled:opacity-50"
          >
            <Text className="text-sm font-bold text-foreground">
              {isEditingPersonal ? "Cancel" : "Edit"}
            </Text>
          </Pressable>
        </View>

        {isEditingPersonal ? (
          <View className="gap-4">
            <View className="items-center gap-2 rounded-[24px] bg-muted p-4">
              <Text className="text-center text-sm text-muted-foreground">
                Tap the camera button on your avatar to choose a new profile
                image from your phone.{" "}
                {isDemoModeEnabled
                  ? "Demo changes are sent for approval before they take effect."
                  : "Your saved changes take effect immediately."}
              </Text>
            </View>
            <FormField
              control={form.control}
              name="firstName"
              label="First name"
              type="text"
            />
            <FormField
              control={form.control}
              name="middleName"
              label="Middle name"
              type="text"
              hint="Optional."
            />
            <FormField
              control={form.control}
              name="lastName"
              label="Last name"
              type="text"
            />
            <FormField
              control={form.control}
              name="address"
              label="Address"
              type="text"
              multiline
            />
            <DateField
              control={form.control}
              name="dateOfBirth"
              label="Date of birth"
              // Caps the picker at today so a future date can't be chosen in
              // the first place; the schema still rejects one that arrives by
              // any other route.
              maximumDate={new Date()}
              dateOnly
            />
            <SelectField
              control={form.control}
              name="gender"
              label="Gender"
              options={GENDER_OPTIONS}
              placeholder="Select gender"
            />
            <SelectField
              control={form.control}
              name="nationality"
              label="Nationality"
              options={nationalityOptions}
              placeholder="Select nationality"
            />
            <SelectField
              control={form.control}
              name="stateOfOrigin"
              label="State of origin"
              options={stateOptions}
              placeholder="Select state of origin"
            />
            <SelectField
              control={form.control}
              name="lgaOfOrigin"
              label="LGA of origin"
              options={lgaOptions}
              placeholder={
                selectedStateId
                  ? "Select LGA of origin"
                  : "Select a state first"
              }
              disabled={!selectedStateId}
            />
            <SelectField
              control={form.control}
              name="bloodGroupId"
              label="Blood group"
              options={bloodGroupOptions}
              placeholder="Select blood group"
            />
            <Button
              onPress={form.handleSubmit(handleSavePersonal)}
              disabled={!form.formState.isValid}
              loading={isSubmittingEdit || isUpdatingProfile}
            >
              {isDemoModeEnabled ? "Submit for Approval" : "Save Changes"}
            </Button>
          </View>
        ) : (
          <View className="gap-3">
            <ProfileInfoRow
              label="First name"
              value={currentProfile.firstName}
              icon="person-outline"
            />
            <ProfileInfoRow
              label="Middle name"
              value={currentProfile.middleName}
              icon="person-outline"
            />
            <ProfileInfoRow
              label="Last name"
              value={currentProfile.lastName}
              icon="person-outline"
            />
            <ProfileInfoRow
              label="Address"
              value={currentProfile.address}
              icon="home-outline"
            />
            <ProfileInfoRow
              label="Date of birth"
              value={currentProfile.dateOfBirth}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Gender"
              value={capitalize(currentProfile.gender)}
              icon="male-female-outline"
            />
            <ProfileInfoRow
              label="Nationality"
              value={currentProfile.nationality}
              icon="flag-outline"
            />
            <ProfileInfoRow
              label="State / LGA of origin"
              value={[currentProfile.stateOfOrigin, currentProfile.lgaOfOrigin]
                .filter(Boolean)
                .join(" · ")}
              icon="location-outline"
            />
            <ProfileInfoRow
              label="Blood group"
              value={bloodGroupLabel}
              icon="water-outline"
            />
          </View>
        )}
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground">
            Guardian info
          </Text>
          <Pressable
            onPress={
              isEditingGuardian
                ? handleCancelGuardian
                : () => setIsEditingGuardian(true)
            }
            disabled={
              !isEditingGuardian && isDemoModeEnabled && !!pendingRequest
            }
            className="rounded-full bg-muted px-4 py-2 disabled:opacity-50"
          >
            <Text className="text-sm font-bold text-foreground">
              {isEditingGuardian ? "Cancel" : "Edit"}
            </Text>
          </Pressable>
        </View>

        {isEditingGuardian ? (
          <View className="gap-4">
            <FormField
              control={guardianForm.control}
              name="guardianFirstName"
              label="Guardian first name"
              type="text"
            />
            <FormField
              control={guardianForm.control}
              name="guardianMiddleName"
              label="Guardian middle name"
              type="text"
              hint="Optional."
            />
            <FormField
              control={guardianForm.control}
              name="guardianLastName"
              label="Guardian last name"
              type="text"
            />
            <FormField
              control={guardianForm.control}
              name="email"
              label="Guardian email"
              type="email"
            />
            <FormField
              control={guardianForm.control}
              name="guardianPhone"
              label="Guardian phone number"
              type="phone"
            />
            <Button
              onPress={guardianForm.handleSubmit(handleSaveGuardian)}
              disabled={!guardianForm.formState.isValid}
              loading={isSubmittingEdit || isUpdatingParent}
            >
              {isDemoModeEnabled ? "Submit for Approval" : "Save Changes"}
            </Button>
          </View>
        ) : (
          <View className="gap-3">
            <ProfileInfoRow
              label="Guardian first name"
              value={currentProfile.guardianFirstName}
              icon="people-outline"
            />
            {!!currentProfile.guardianMiddleName && (
              <ProfileInfoRow
                label="Guardian middle name"
                value={currentProfile.guardianMiddleName}
                icon="people-outline"
              />
            )}
            <ProfileInfoRow
              label="Guardian last name"
              value={currentProfile.guardianLastName}
              icon="people-outline"
            />
            <ProfileInfoRow
              label="Guardian email"
              value={currentProfile.email}
              icon="mail-outline"
            />
            <ProfileInfoRow
              label="Guardian phone number"
              value={currentProfile.guardianPhone}
              icon="call-outline"
            />
          </View>
        )}
      </Card>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">Academic info</Text>
        <View className="gap-3">
          <ProfileInfoRow
            label="Session"
            value={currentProfile.session}
            icon="calendar-outline"
          />
          <ProfileInfoRow
            label="Term"
            value={formatTermName(currentProfile.term)}
            icon="book-outline"
          />
          <ProfileInfoRow
            label="Class"
            value={currentProfile.class}
            icon="school-outline"
          />
          <ProfileInfoRow
            label="Class arm"
            value={currentProfile.classArm}
            icon="ribbon-outline"
          />
        </View>
      </Card>
      <SecurityCard onChangePassword={() => setChangePasswordVisible(true)} />
      <ChangePasswordSheet
        visible={changePasswordVisible}
        onClose={() => setChangePasswordVisible(false)}
      />
      <PrivacyPolicyCard />
      <LogoutCard />
    </Screen>
  );
}
