import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Card } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { useGetStaffDashboard } from "~/features/staff/hooks";

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: number;
}) {
  const colors = useThemeColors();

  return (
    <Card className="flex-1 gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        <View className="bg-primary/15 h-8 w-8 items-center justify-center rounded-full">
          <Ionicons name={icon} size={16} color={colors.primary} />
        </View>
      </View>
      <Text className="text-3xl font-bold text-foreground">{value}</Text>
    </Card>
  );
}

function DemoDashboard() {
  const { data, isLoading } = useGetStaffDashboard();

  if (isLoading || !data) {
    return (
      <View className="gap-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </View>
    );
  }

  return (
    <View className="gap-4">
      <View className="flex-row gap-3">
        <StatCard
          icon="people-outline"
          label="Assigned classes"
          value={data.assignedClassesCount}
        />
        <StatCard
          icon="book-outline"
          label="Subjects"
          value={data.subjectsCount}
        />
      </View>

      <Card>
        <Text className="mb-3 text-sm font-semibold text-foreground">
          Teacher profile
        </Text>
        <View className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-muted-foreground">Name</Text>
            <Text className="text-xs font-medium text-foreground">
              {data.profile.name}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-muted-foreground">Email</Text>
            <Text className="text-xs font-medium text-foreground">
              {data.profile.email}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-muted-foreground">Role</Text>
            <Text className="text-xs font-medium text-foreground">
              {data.profile.role}
            </Text>
          </View>
        </View>
      </Card>

      <Card>
        <Text className="mb-3 text-sm font-semibold text-foreground">
          Assigned classes & subjects
        </Text>
        <View className="gap-4">
          {data.classes.map((c) => (
            <View key={`${c.className}-${c.arm}`} className="gap-2">
              <Text className="text-sm font-medium text-foreground">
                {c.className} {c.arm}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {c.subjects.map((subject) => (
                  <Badge key={subject} label={subject} />
                ))}
              </View>
            </View>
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
          Your classes and students will show up here.
        </Text>
      </View>

      {isDemoModeEnabled ? <DemoDashboard /> : <Placeholder />}
    </Screen>
  );
}
