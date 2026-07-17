import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Card } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";

interface AssignmentComingSoonProps {
  audience: "staff" | "student";
}

export function AssignmentComingSoon({ audience }: AssignmentComingSoonProps) {
  const colors = useThemeColors();
  const message =
    audience === "staff"
      ? "Creating assignments, reviewing submissions, and grading class work will be available here soon."
      : "Your class assignments, due dates, and submission history will be available here soon.";

  return (
    <Screen
      scroll={false}
      contentContainerStyle={{ paddingBottom: 128 }}
      className="bg-muted"
    >
      <View className="flex-1 justify-center">
        <Card className="items-center gap-5 rounded-[32px] p-8">
          <View className="bg-primary/20 h-20 w-20 items-center justify-center rounded-[28px]">
            <Ionicons name="library-outline" size={34} color={colors.primary} />
          </View>
          <View className="items-center gap-2">
            <Text className="text-center text-2xl font-bold text-foreground">
              Assignments Coming Soon
            </Text>
            <Text className="text-center text-sm leading-6 text-muted-foreground">
              {message}
            </Text>
          </View>
        </Card>
      </View>
    </Screen>
  );
}
