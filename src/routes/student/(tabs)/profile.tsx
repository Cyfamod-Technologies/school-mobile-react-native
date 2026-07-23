import { useEffect, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { LogoutCard } from "~/components/logout-card";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { DateField } from "~/components/forms/date-field";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";
import { getInitials } from "~/lib/utils/helpers";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  useGetStudentDashboard,
  useStudentBloodGroups,
  useStudentCountries,
  useStudentStates,
  useUpdateStudentProfile,
} from "~/features/student/hooks";
import { useGetProfile } from "~/features/auth/hooks";
import { isDemoModeEnabled } from "~/lib/config/demo";
import type { StudentProfile } from "~/features/student/types";
import {
  studentProfileSchema,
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
  fullName: "",
  email: "",
  phone: "",
  address: "",
  guardianName: "",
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

function diffProfile(
  before: StudentProfileFormValues,
  after: StudentProfileFormValues,
): Partial<StudentProfileFormValues> {
  const changes: Partial<StudentProfileFormValues> = {};
  for (const key of Object.keys(after) as (keyof StudentProfileFormValues)[]) {
    if (after[key] !== before[key]) {
      (changes as Record<string, unknown>)[key] = after[key];
    }
  }
  return changes;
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
  const [isEditing, setIsEditing] = useState(false);
  const [currentProfile, setCurrentProfile] =
    useState<StudentProfileFormValues>(EMPTY_PROFILE);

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
  const { data: countries } = useStudentCountries();
  const { data: states } = useStudentStates();
  const { data: bloodGroups } = useStudentBloodGroups();

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { isValid },
  } = useForm<StudentProfileFormValues>({
    resolver: zodResolver(studentProfileSchema),
    mode: "onChange",
    defaultValues: currentProfile,
  });

  const formProfile = watch();
  const visibleProfile = isEditing ? formProfile : currentProfile;
  const nationalityOptions = (countries ?? []).map((country) => ({
    label: country.name,
    value: country.name,
  }));
  const stateOptions = (states ?? []).map((state) => ({
    label: state.name,
    value: state.name,
  }));
  const bloodGroupOptions = (bloodGroups ?? []).map((group) => ({
    label: group.name,
    value: group.id,
  }));
  const bloodGroupLabel =
    bloodGroupOptions.find((option) => option.value === currentProfile.bloodGroupId)
      ?.label ?? currentProfile.bloodGroupId;

  useEffect(() => {
    if (!profile) return;
    setCurrentProfile(profile);
    reset(profile);
  }, [profile, reset]);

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

    setValue("profileImageUrl", result.assets[0].uri, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleSave = (values: StudentProfileFormValues) => {
    const changes = diffProfile(currentProfile, values);
    if (Object.keys(changes).length === 0) {
      setIsEditing(false);
      return;
    }

    if (isDemoModeEnabled) {
      submitEditRequest(
        { targetAdmissionNumber, requestedBy: role, changes },
        {
          onSuccess: () => {
            reset(currentProfile);
            setIsEditing(false);
          },
        },
      );
      return;
    }

    updateProfile(
      { current: currentProfile, changes },
      {
        onSuccess: (dashboard) => {
          setCurrentProfile(dashboard.profile);
          reset(dashboard.profile);
          setIsEditing(false);
        },
      },
    );
  };

  const handleCancel = () => {
    reset(currentProfile);
    setIsEditing(false);
  };

  if (!storedRole) {
    return (
      <Screen className="bg-muted">
        <BackButton returnTo="dashboard" />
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
        <BackButton returnTo="dashboard" />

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
        <BackButton returnTo="dashboard" />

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
        {!isLoading && <LogoutCard />}
      </Screen>
    );
  }

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <BackButton returnTo="dashboard" />

      <View className="items-center gap-4">
        <View>
          <ProfileAvatar
            fullName={visibleProfile.fullName}
            imageUrl={visibleProfile.profileImageUrl}
          />
          {isEditing && (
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
        <View className="items-center">
          <Text className="text-xl font-bold text-foreground">
            {visibleProfile.fullName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {visibleProfile.admissionNumber}
          </Text>
        </View>
      </View>

      {isDemoModeEnabled && pendingRequest && !isEditing && (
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
              Your submitted changes will take effect once an admin reviews and
              approves them.
            </Text>
          </View>
        </View>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground">
            Personal info
          </Text>
          <Pressable
            onPress={isEditing ? handleCancel : () => setIsEditing(true)}
            disabled={!isEditing && isDemoModeEnabled && !!pendingRequest}
            className="rounded-full bg-muted px-4 py-2 disabled:opacity-50"
          >
            <Text className="text-sm font-bold text-foreground">
              {isEditing ? "Cancel" : "Edit"}
            </Text>
          </Pressable>
        </View>

        {isEditing ? (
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
              control={control}
              name="fullName"
              label="Full name"
              type="text"
            />
            <FormField
              control={control}
              name="email"
              label="Guardian email"
              type="email"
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
              name="guardianName"
              label="Guardian name"
              type="text"
            />
            <FormField
              control={control}
              name="guardianPhone"
              label="Guardian phone"
              type="phone"
            />
            <Button
              onPress={handleSubmit(handleSave)}
              disabled={!isValid}
              loading={isSubmittingEdit || isUpdatingProfile}
            >
              {isDemoModeEnabled ? "Submit for Approval" : "Save Changes"}
            </Button>
          </View>
        ) : (
          <View className="gap-3">
            <ProfileInfoRow
              label="Admission number"
              value={currentProfile.admissionNumber}
              icon="id-card-outline"
            />
            <ProfileInfoRow
              label="Full name"
              value={currentProfile.fullName}
              icon="person-outline"
            />
            <ProfileInfoRow
              label="Guardian email"
              value={currentProfile.email}
              icon="mail-outline"
            />
            <ProfileInfoRow
              label="Address"
              value={currentProfile.address}
              icon="home-outline"
            />
            <ProfileInfoRow
              label="Guardian"
              value={[currentProfile.guardianName, currentProfile.guardianPhone]
                .filter(Boolean)
                .join(" · ")}
              icon="people-outline"
            />
          </View>
        )}
      </Card>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-foreground">Bio data</Text>
          <Text className="text-sm text-muted-foreground">
            Required before you can view your results.
          </Text>
        </View>

        {isEditing ? (
          <View className="gap-4">
            <DateField
              control={control}
              name="dateOfBirth"
              label="Date of birth"
              dateOnly
            />
            <SelectField
              control={control}
              name="gender"
              label="Gender"
              options={GENDER_OPTIONS}
              placeholder="Select gender"
            />
            <SelectField
              control={control}
              name="nationality"
              label="Nationality"
              options={nationalityOptions}
              placeholder="Select nationality"
            />
            <SelectField
              control={control}
              name="stateOfOrigin"
              label="State of origin"
              options={stateOptions}
              placeholder="Select state of origin"
            />
            <FormField
              control={control}
              name="lgaOfOrigin"
              label="LGA of origin"
              type="text"
            />
            <SelectField
              control={control}
              name="bloodGroupId"
              label="Blood group"
              options={bloodGroupOptions}
              placeholder="Select blood group"
            />
          </View>
        ) : (
          <View className="gap-3">
            <ProfileInfoRow
              label="Date of birth"
              value={currentProfile.dateOfBirth}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Gender"
              value={currentProfile.gender}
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
            value={currentProfile.term}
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
      <LogoutCard />
    </Screen>
  );
}
