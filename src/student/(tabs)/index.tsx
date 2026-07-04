import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Card } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { useGetStudentDashboard } from "~/features/student/hooks";

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-xs font-medium text-foreground">{value}</Text>
    </View>
  );
}

function DemoDashboard() {
  const { data, isLoading } = useGetStudentDashboard();

  if (isLoading || !data) {
    return (
      <View className="gap-3">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </View>
    );
  }

  return (
    <View className="gap-4">
      <Card>
        <Text className="mb-3 text-sm font-semibold text-foreground">
          My profile
        </Text>
        <View className="gap-2">
          <ProfileRow
            label="Admission No"
            value={data.profile.admissionNumber}
          />
          <ProfileRow label="Full Name" value={data.profile.fullName} />
          <ProfileRow label="Session" value={data.profile.session} />
          <ProfileRow label="Term" value={data.profile.term} />
          <ProfileRow label="Class" value={data.profile.class} />
          <ProfileRow label="Class Arm" value={data.profile.classArm} />
        </View>
      </Card>

      <Card>
        <Text className="mb-3 text-sm font-semibold text-foreground">
          My subjects ({data.subjects.length})
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {data.subjects.map((subject) => (
            <Badge key={subject} label={subject} />
          ))}
        </View>
      </Card>
    </View>
  );
}

function Placeholder() {
  const colors = useThemeColors();

  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <View className="bg-primary/15 h-10 w-10 items-center justify-center rounded-full">
          <Ionicons name="rocket-outline" size={20} color={colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-foreground">
            You&apos;re all set
          </Text>
          <Text className="text-xs text-muted-foreground">
            Auth, theming, networking, and the UI kit are ready to use.
          </Text>
        </View>
      </View>
    </Card>
  );
}

export default function HomeScreen() {
  return (
    <Screen>
      <View className="gap-1">
        <Text className="text-2xl font-semibold text-foreground">Home</Text>
        <Text className="text-sm text-muted-foreground">
          Your subjects and results will show up here.
        </Text>
      </View>

      {isDemoModeEnabled ? <DemoDashboard /> : <Placeholder />}
    </Screen>
  );
}
