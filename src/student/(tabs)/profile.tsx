import { useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { useThemeColors } from "~/lib/colors";
import { getInitials } from "~/lib/utils/helpers";
import { useGetStudentDashboard } from "~/features/student/hooks";
import { DEMO_STUDENT_DASHBOARD } from "~/features/student/demo-data";
import type { StudentProfile } from "~/features/student/types";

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
  const [form, setForm] = useState<StudentProfile>(profile);
  const initials = useMemo(() => getInitials(form.fullName), [form.fullName]);

  const updateField = (key: keyof StudentProfile, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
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
            fullName={form.fullName}
            imageUrl={form.profileImageUrl}
          />
          {isEditing && (
            <Pressable
              className="absolute bottom-0 right-0 h-11 w-11 items-center justify-center rounded-2xl bg-card"
              style={cardShadow}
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
            {form.fullName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {form.admissionNumber}
          </Text>
        </View>
      </View>

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-bold text-foreground">
            Personal info
          </Text>
          <Pressable
            onPress={() => setIsEditing((current) => !current)}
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
              <View className="bg-primary/20 h-16 w-16 items-center justify-center rounded-full">
                <Text className="text-xl font-bold text-foreground">
                  {initials}
                </Text>
              </View>
              <Input
                label="Profile image URL"
                value={form.profileImageUrl ?? ""}
                onChangeText={(value) => updateField("profileImageUrl", value)}
                placeholder="Paste image URL"
                containerClassName="w-full"
              />
            </View>
            <Input
              label="Full name"
              value={form.fullName}
              onChangeText={(value) => updateField("fullName", value)}
            />
            <Input
              label="Phone"
              value={form.phone}
              onChangeText={(value) => updateField("phone", value)}
              keyboardType="phone-pad"
            />
            <Input
              label="Email"
              value={form.email}
              onChangeText={(value) => updateField("email", value)}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              label="Address"
              value={form.address}
              onChangeText={(value) => updateField("address", value)}
              multiline
            />
            <Input
              label="Guardian name"
              value={form.guardianName}
              onChangeText={(value) => updateField("guardianName", value)}
            />
            <Input
              label="Guardian phone"
              value={form.guardianPhone}
              onChangeText={(value) => updateField("guardianPhone", value)}
              keyboardType="phone-pad"
            />
            <Button
              onPress={() => setIsEditing(false)}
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
              value={form.admissionNumber}
              icon="id-card-outline"
            />
            <InfoRow
              label="Full name"
              value={form.fullName}
              icon="person-outline"
            />
            <InfoRow label="Phone" value={form.phone} icon="call-outline" />
            <InfoRow label="Email" value={form.email} icon="mail-outline" />
            <InfoRow label="Address" value={form.address} icon="home-outline" />
            <InfoRow
              label="Guardian"
              value={`${form.guardianName} · ${form.guardianPhone}`}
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
            value={form.session}
            icon="calendar-outline"
          />
          <InfoRow label="Term" value={form.term} icon="book-outline" />
          <InfoRow label="Class" value={form.class} icon="school-outline" />
          <InfoRow
            label="Class arm"
            value={form.classArm}
            icon="ribbon-outline"
          />
        </View>
      </Card>
    </Screen>
  );
}
