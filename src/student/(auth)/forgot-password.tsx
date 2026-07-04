import { View, Text } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthShell } from "~/components/auth-shell";
import { Logo } from "~/components/logo";
import { Button } from "~/components/ui/button";
import { useThemeColors } from "~/lib/colors";

/**
 * Students have no self-service password reset — they don't have an email
 * on file to send a reset code to. This screen just points them to their
 * teacher/school administrator instead of showing a form.
 */
export default function StudentForgotPasswordScreen() {
  const colors = useThemeColors();

  return (
    <AuthShell>
      <View className="flex-col items-center gap-2">
        <Logo size="lg" />
        <View className="items-center gap-1">
          <Text className="text-2xl font-bold text-foreground">
            Forgot password?
          </Text>
        </View>
      </View>

      <View className="items-center gap-4">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-accent">
          <Ionicons name="people-outline" size={28} color={colors.primary} />
        </View>
        <Text className="text-center text-sm leading-relaxed text-muted-foreground">
          Students can&apos;t reset their password from the app. Please contact
          your teacher or school administrator — they can reset it for you.
        </Text>
      </View>

      <Button size="lg" onPress={() => router.replace("/(auth)/login")}>
        Back to login
      </Button>
    </AuthShell>
  );
}
