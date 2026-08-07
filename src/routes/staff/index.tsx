import { useEffect, useState } from "react";
import { View, Text, StatusBar } from "react-native";
import { router } from "expo-router";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { AuthShell } from "~/components/auth-shell";
import { Logo } from "~/components/logo";
import { Button } from "~/components/ui/button";
import { hasToken } from "~/lib/secure-storage";

export default function SplashIndex() {
  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(16);

  const [showGetStarted, setShowGetStarted] = useState(false);

  useEffect(() => {
    hasToken().then((authenticated) => {
      if (authenticated) {
        router.replace("/(tabs)");
      } else {
        setShowGetStarted(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!showGetStarted) return;
    contentOpacity.value = withDelay(150, withTiming(1, { duration: 500 }));
    contentTranslateY.value = withDelay(
      150,
      withTiming(0, { duration: 500, easing: Easing.out(Easing.quad) }),
    );
  }, [showGetStarted, contentOpacity, contentTranslateY]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  return (
    <AuthShell card={false} scroll={false}>
      <StatusBar barStyle="light-content" />

      <View className="flex-1 items-center justify-center">
        <Logo size="xl" reversed />

        {showGetStarted && (
          <Animated.View
            style={[
              contentStyle,
              { position: "absolute", bottom: 0, left: 0, right: 0 },
            ]}
            className="gap-6 pb-6"
          >
            <View className="items-center gap-2">
              <Text className="text-center text-3xl font-bold text-card">
                Welcome
              </Text>
              <Text className="text-center text-sm leading-relaxed text-white">
                Manage your classes and students, all in one place.
              </Text>
            </View>

            <Button
              size="lg"
              className="bg-card"
              textClassName="text-secondary"
              onPress={() => router.replace("/(auth)/login")}
            >
              Get started
            </Button>
          </Animated.View>
        )}
      </View>
    </AuthShell>
  );
}
