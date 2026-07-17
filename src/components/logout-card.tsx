import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { useLogout } from "~/features/auth/hooks";
import { useThemeColors } from "~/lib/colors";

export function LogoutCard() {
  const colors = useThemeColors();
  const { mutate: logout, isPending } = useLogout();

  return (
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
  );
}
