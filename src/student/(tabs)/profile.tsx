import { useEffect, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { FormField } from "~/components/forms/form-field";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";
import { getInitials } from "~/lib/utils/helpers";
import { useGetStudentDashboard } from "~/features/student/hooks";
import { DEMO_STUDENT_DASHBOARD } from "~/features/student/demo-data";
import {
  studentProfileSchema,
  type StudentProfileFormValues,
} from "~/features/student/schemas";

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
  const { data } = useGetStudentDashboard();
  const profile = data?.profile ?? DEMO_STUDENT_DASHBOARD.profile;
  const [isEditing, setIsEditing] = useState(false);
  const [currentProfile, setCurrentProfile] =
    useState<StudentProfileFormValues>(profile);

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

  useEffect(() => {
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
    setCurrentProfile(values);
    reset(values);
    setIsEditing(false);
  };

  const handleCancel = () => {
    reset(currentProfile);
    setIsEditing(false);
  };

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="items-center gap-4">
        <Text className="text-3xl font-bold text-foreground">Profile</Text>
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

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground">
            Personal info
          </Text>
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
            <View className="items-center gap-2 rounded-[24px] bg-muted p-4">
              <Text className="text-center text-sm text-muted-foreground">
                Tap the camera button on your avatar to choose a new profile
                image from your phone.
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
              className="bg-foreground"
              textClassName="text-background"
            >
              Save Changes
            </Button>
          </View>
        ) : (
          <View className="gap-3">
            <InfoRow
              label="Admission number"
              value={currentProfile.admissionNumber}
              icon="id-card-outline"
            />
            <InfoRow
              label="Full name"
              value={currentProfile.fullName}
              icon="person-outline"
            />
            <InfoRow
              label="Phone"
              value={currentProfile.phone}
              icon="call-outline"
            />
            <InfoRow
              label="Email"
              value={currentProfile.email}
              icon="mail-outline"
            />
            <InfoRow
              label="Address"
              value={currentProfile.address}
              icon="home-outline"
            />
            <InfoRow
              label="Guardian"
              value={`${currentProfile.guardianName} · ${currentProfile.guardianPhone}`}
              icon="people-outline"
            />
          </View>
        )}
      </Card>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">Academic info</Text>
        <View className="gap-3">
          <InfoRow
            label="Session"
            value={currentProfile.session}
            icon="calendar-outline"
          />
          <InfoRow
            label="Term"
            value={currentProfile.term}
            icon="book-outline"
          />
          <InfoRow
            label="Class"
            value={currentProfile.class}
            icon="school-outline"
          />
          <InfoRow
            label="Class arm"
            value={currentProfile.classArm}
            icon="ribbon-outline"
          />
        </View>
      </Card>
    </Screen>
  );
}
