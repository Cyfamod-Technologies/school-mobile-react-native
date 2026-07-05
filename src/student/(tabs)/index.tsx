import { Image, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Screen } from "~/components/screen";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useGetStudentDashboard } from "~/features/student/hooks";
import { DEMO_STUDENT_DASHBOARD } from "~/features/student/demo-data";
import { getInitials } from "~/lib/utils/helpers";

type SummaryIcon = React.ComponentProps<typeof Ionicons>["name"];

interface SummaryCardProps {
  label: string;
  value: string;
  icon: SummaryIcon;
}

function SummaryCard({ label, value, icon }: SummaryCardProps) {
  const colors = useThemeColors();

  return (
    <View className="w-[48%] overflow-hidden rounded-[28px]" style={cardShadow}>
      <LinearGradient
        colors={["#F8CF74", "#F2AA43"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          minHeight: 128,
          padding: 16,
          gap: 20,
          justifyContent: "flex-start",
        }}
      >
        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-white/35">
          <Ionicons name={icon} size={21} color={colors.foreground} />
        </View>
        <View className="gap-1">
          <Text
            className="text-foreground/75 text-[11px] font-semibold uppercase tracking-wide"
            numberOfLines={1}
          >
            {label}
          </Text>
          <Text
            className="text-2xl font-bold text-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {value}
          </Text>
        </View>
      </LinearGradient>
    </View>
  );
}

function SubjectChip({ subject }: { subject: string }) {
  return (
    <View className="rounded-full bg-muted px-3 py-2">
      <Text className="text-xs font-semibold text-foreground">{subject}</Text>
    </View>
  );
}

function DashboardAvatar({
  fullName,
  imageUrl,
}: {
  fullName: string;
  imageUrl?: string;
}) {
  return (
    <View
      className="bg-primary/20 h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-card"
      style={cardShadow}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          className="h-full w-full"
          resizeMode="cover"
        />
      ) : (
        <Text className="text-base font-bold text-foreground">
          {getInitials(fullName)}
        </Text>
      )}
    </View>
  );
}

export default function DashboardScreen() {
  const colors = useThemeColors();
  const { data, isLoading } = useGetStudentDashboard();
  const dashboard = data ?? DEMO_STUDENT_DASHBOARD;
  const firstName = dashboard.profile.fullName.split(" ")[0] ?? "Student";

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="flex-row items-center justify-between">
        <View className="gap-1">
          <Text className="text-2xl font-bold text-foreground">
            Hello, {firstName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            Here is your academic snapshot.
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("./profile")}
          className="rounded-full"
        >
          <DashboardAvatar
            fullName={dashboard.profile.fullName}
            imageUrl={dashboard.profile.profileImageUrl}
          />
        </Pressable>
      </View>

      {isLoading ? (
        <View className="flex-row flex-wrap gap-3">
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
          <Skeleton className="h-32 w-[48%] rounded-[28px]" />
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-3">
          <SummaryCard
            label="Current session"
            value={dashboard.profile.session}
            icon="calendar-outline"
          />
          <SummaryCard
            label="Current term"
            value={dashboard.profile.term}
            icon="book-outline"
          />
          <SummaryCard
            label="Class"
            value={dashboard.profile.class}
            icon="people-outline"
          />
          <SummaryCard
            label="Class arm"
            value={dashboard.profile.classArm}
            icon="school-outline"
          />
          <SummaryCard
            label="Total subjects"
            value={String(dashboard.subjects.length)}
            icon="library-outline"
          />
        </View>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text className="text-xl font-bold text-foreground">
              Assigned subjects
            </Text>
            <Text className="text-sm text-muted-foreground">
              Subjects for your current class and arm.
            </Text>
          </View>
          <View className="bg-primary/15 rounded-full px-3 py-1.5">
            <Text className="text-xs font-bold text-foreground">
              {dashboard.subjects.length} total
            </Text>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {dashboard.subjects.map((subject) => (
            <SubjectChip key={subject} subject={subject} />
          ))}
        </View>
      </Card>

      <Card className="gap-4 rounded-[28px] bg-foreground p-5">
        <View className="gap-1">
          <Text className="text-xl font-bold text-background">
            Quick action
          </Text>
          <Text className="text-sm text-white/75">
            Check and download your term result with your result PIN.
          </Text>
        </View>
        <Button
          onPress={() => router.push("./results")}
          className="bg-card"
          textClassName="text-foreground"
          icon={
            <Ionicons
              name="document-text-outline"
              size={18}
              color={colors.foreground}
            />
          }
        >
          View Results
        </Button>
      </Card>
    </Screen>
  );
}
