import { View, Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Card } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { getInitials } from "~/lib/utils/helpers";
import { useGetStaffStudentDetail } from "~/features/staff-students/hooks";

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

export default function StudentDetailScreen() {
  const { admissionNumber } = useLocalSearchParams<{
    admissionNumber: string;
  }>();
  const { data: student, isLoading } = useGetStaffStudentDetail(
    admissionNumber ?? "",
  );

  if (isLoading || !student) {
    return (
      <Screen
        variant="detail"
        contentContainerStyle={{ gap: 16 }}
        className="bg-muted"
      >
        <Skeleton className="h-24 rounded-[28px]" />
        <Skeleton className="h-40 rounded-[28px]" />
      </Screen>
    );
  }

  return (
    <Screen
      variant="detail"
      contentContainerStyle={{ paddingBottom: 32, gap: 22 }}
      className="bg-muted"
    >
      <View className="items-center gap-3">
        <View className="bg-primary/20 h-24 w-24 items-center justify-center rounded-full border-4 border-card">
          <Text className="text-2xl font-bold text-foreground">
            {getInitials(student.fullName)}
          </Text>
        </View>
        <View className="items-center gap-1">
          <Text className="text-xl font-bold text-foreground">
            {student.fullName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {student.admissionNumber}
          </Text>
          <Badge
            label={student.status}
            variant={student.status === "Active" ? "success" : "outline"}
          />
        </View>
      </View>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">Student info</Text>
        <InfoRow
          label="Class"
          value={`${student.class} ${student.classArm}`}
          icon="school-outline"
        />
        <InfoRow
          label="Session"
          value={student.session}
          icon="calendar-outline"
        />
        <InfoRow label="Email" value={student.email} icon="mail-outline" />
        <InfoRow label="Phone" value={student.phone} icon="call-outline" />
        <InfoRow label="Address" value={student.address} icon="home-outline" />
      </Card>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">
          Parent / Guardian
        </Text>
        <InfoRow
          label="Parent"
          value={student.parentName ?? "Not linked"}
          icon="person-outline"
        />
        <InfoRow
          label="Guardian"
          value={`${student.guardianName} · ${student.guardianPhone}`}
          icon="people-outline"
        />
      </Card>
    </Screen>
  );
}
