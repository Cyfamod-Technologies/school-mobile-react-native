import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { ThemeToggle } from "~/components/theme-toggle";
import { isThemeSwitchEnabled } from "~/lib/config/features";
import { useThemeColors } from "~/lib/colors";
import { useLogout } from "~/features/auth/hooks";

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
        <SettingsRow
          label="Profile"
          description="Manage your staff bio-data from the Profile tab."
          icon="person-circle-outline"
        />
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
