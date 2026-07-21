import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Screen } from "~/components/screen";
import { Avatar } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useGetStudentDashboard } from "~/features/student/hooks";
import { useGetProfile } from "~/features/auth/hooks";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";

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
        <View className="gap-0.5">
          <Text
            className="text-foreground/75 text-xs font-semibold uppercase tracking-wide"
            numberOfLines={1}
          >
            {label}
          </Text>
          <Text
            className="text-xl font-bold text-foreground"
            numberOfLines={1}
            // adjustsFontSizeToFit
            // minimumFontScale={0.75}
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

export default function DashboardScreen() {
  const colors = useThemeColors();
  const role = useAuthStore((state) => state.role);
  const { data, isLoading, error, refetch } = useGetStudentDashboard();
  const { data: parentAccount } = useGetProfile(role === "parent");

  if (!role) {
    return (
      <Screen className="bg-muted">
        <Card className="rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            Loading dashboard…
          </Text>
        </Card>
      </Screen>
    );
  }

  if (role === "parent" && !isDemoModeEnabled) {
    const parentName =
      parentAccount?.full_name || parentAccount?.name || "Parent";

    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
        className="bg-muted"
      >
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text className="text-2xl font-bold text-foreground">
              Hello, {parentName.split(" ")[0]}
            </Text>
            <Text className="text-sm text-muted-foreground">
              Your parent account is connected.
            </Text>
          </View>
          <Pressable
            onPress={() =>
              router.push("/profile" as Parameters<typeof router.push>[0])
            }
            className="rounded-full"
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Avatar value={parentName} />
          </Pressable>
        </View>
        <Card className="gap-3 rounded-[28px] p-5">
          <View className="bg-primary/15 h-12 w-12 items-center justify-center rounded-2xl">
            <Ionicons name="people-outline" size={23} color={colors.primary} />
          </View>
          <Text className="text-lg font-bold text-foreground">
            Linked child access is not available yet
          </Text>
          <Text className="text-sm text-muted-foreground">
            The current server profile returns how many students are linked, but
            it does not return the child records needed for dashboard, result,
            profile, or assignment access.
          </Text>
          <View className="rounded-2xl bg-muted px-4 py-3">
            <Text className="text-xs text-muted-foreground">
              Linked students
            </Text>
            <Text className="text-2xl font-bold text-foreground">
              {parentAccount?.linkedStudentsCount ?? 0}
            </Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
        className="bg-muted"
      >
        <Card className="gap-3 rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            {isLoading ? "Loading dashboard…" : "Could not load dashboard"}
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
      </Screen>
    );
  }

  const dashboard = data;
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
          <Avatar
            value={dashboard.profile.fullName}
            src={dashboard.profile.profileImageUrl}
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
