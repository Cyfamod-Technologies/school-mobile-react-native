import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Avater } from "~/components/ui/avater";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { ThemeToggle } from "~/components/theme-toggle";
import { isThemeSwitchEnabled } from "~/lib/config/features";
import { useThemeColors } from "~/lib/colors";
import { useLogout } from "~/features/auth/hooks";
import { useGetStaffDashboard } from "~/features/staff/hooks";
import { DEMO_STAFF_DASHBOARD } from "~/features/staff/demo-data";

function SettingsRow({
  label,
  description,
  icon,
}: {
  label: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}) {
  const colors = useThemeColors();

  return (
    <View className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3">
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-card">
        <Ionicons name={icon} size={19} color={colors.foreground} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-foreground">{label}</Text>
        <Text className="text-sm text-muted-foreground">{description}</Text>
      </View>
    </View>
  );
}

function ProfileCard() {
  const colors = useThemeColors();
  const { data, isLoading } = useGetStaffDashboard();
  const dashboard = data ?? DEMO_STAFF_DASHBOARD;
  const profile = dashboard.profile;

  if (isLoading) {
    return (
      <View className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3">
        <Skeleton className="h-12 w-12 rounded-full" />
        <View className="flex-1 gap-1">
          <Skeleton className="h-4 w-32 rounded-lg" />
          <Skeleton className="h-3 w-48 rounded-lg" />
        </View>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/profile",
          params: { returnTo: "settings" },
        } as Parameters<typeof router.push>[0])
      }
      className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3 active:opacity-70"
    >
      <Avater value={profile.name} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-foreground">
          {profile.name}
        </Text>
        <Text className="text-sm text-muted-foreground">
          {profile.email} · {profile.role}
        </Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={20}
        color={colors["muted-foreground"]}
      />
    </Pressable>
  );
}

export default function StaffSettingsScreen() {
  const colors = useThemeColors();
  const { mutate: logout, isPending } = useLogout();

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="gap-1">
        <Text className="text-3xl font-bold text-foreground">Settings</Text>
      </View>

      <Card className="gap-3 rounded-[28px] p-5">
        <Text className="text-xl font-bold text-foreground">Account</Text>
        <ProfileCard />
        <SettingsRow
          label="Session"
          description="You are signed in on this device."
          icon="shield-checkmark-outline"
        />
        {isThemeSwitchEnabled && (
          <View className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3">
            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-card">
              <Ionicons
                name="color-palette-outline"
                size={19}
                color={colors.foreground}
              />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-semibold text-foreground">
                Appearance
              </Text>
              <Text className="text-sm text-muted-foreground">
                Switch between light and dark themes.
              </Text>
            </View>
            <ThemeToggle />
          </View>
        )}
      </Card>

      <View className="flex-1" />

      <Card className="gap-3 rounded-[28px] p-5">
        <View className="gap-1">
          <Text className="text-lg font-bold text-foreground">
            Leave this account?
          </Text>
          <Text className="text-sm text-muted-foreground">
            Logging out clears this session and returns you to the login screen.
          </Text>
        </View>
        <Button
          variant="destructive"
          onPress={() => logout()}
          loading={isPending}
          icon={
            <Ionicons
              name="log-out-outline"
              size={18}
              color={colors["destructive-foreground"]}
            />
          }
        >
          Log out
        </Button>
      </Card>
    </Screen>
  );
}
