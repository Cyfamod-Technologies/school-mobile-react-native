import { useCallback } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { timeAgo } from "~/lib/utils/helpers";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "~/features/notifications/hooks";
import { handleNotificationTap } from "~/features/notifications/push";
import type { StudentNotification } from "~/features/notifications/types";

type Icon = React.ComponentProps<typeof Ionicons>["name"];

const TYPE_ICON: Record<string, Icon> = {
  result_pin: "key-outline",
  attendance: "calendar-outline",
};

function NotificationCard({
  notification,
  onPress,
}: {
  notification: StudentNotification;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const isUnread = !notification.readAt;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={notification.title}
      className="active:opacity-70"
    >
      <Card
        className={`flex-row gap-3 rounded-[24px] p-4 ${
          isUnread ? "border-primary/30 border" : ""
        }`}
        style={cardShadow}
      >
        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-muted">
          <Ionicons
            name={TYPE_ICON[notification.type] ?? "notifications-outline"}
            size={20}
            color={colors.foreground}
          />
        </View>
        <View className="flex-1 gap-1">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="flex-1 text-sm font-bold text-foreground">
              {notification.title}
            </Text>
            {isUnread && (
              <View className="mt-1.5 h-2 w-2 rounded-full bg-primary" />
            )}
          </View>
          <Text className="text-sm leading-5 text-muted-foreground">
            {notification.body}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {timeAgo(notification.sentAt ?? notification.createdAt)}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

export default function NotificationsScreen() {
  const colors = useThemeColors();
  const { data, isLoading, isRefetching, refetch } = useNotifications(false);
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markAllRead } = useMarkAllNotificationsRead();

  // Covers switching to this tab without ever backgrounding the app — the
  // app-foreground refetch (`refetchOnWindowFocus: "always"` on the hook)
  // only fires on an actual background/foreground transition.
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const handleOpen = (notification: StudentNotification) => {
    if (!notification.readAt) markRead(notification.id);
    // Always fetches fresh data for whatever screen this lands on, rather
    // than trusting this list's copy of it — see `handleNotificationTap`.
    handleNotificationTap(notification.data);
  };

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 12 }}
      className="bg-muted"
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={refetch}
          tintColor={colors.primary}
        />
      }
      header={
        <View className="gap-2 pb-4">
          <BackButton />
          <Text className="text-3xl font-bold text-foreground">
            Notifications
          </Text>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-muted-foreground">
              {unreadCount > 0
                ? `${unreadCount} unread`
                : "You're all caught up."}
            </Text>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                textClassName="text-primary text-xs"
                onPress={() => markAllRead()}
              >
                Mark all read
              </Button>
            )}
          </View>
        </View>
      }
    >
      {isLoading ? (
        <>
          <Skeleton className="h-24 rounded-[24px]" />
          <Skeleton className="h-24 rounded-[24px]" />
          <Skeleton className="h-24 rounded-[24px]" />
        </>
      ) : notifications.length === 0 ? (
        <Card className="items-center gap-3 rounded-[28px] p-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-muted">
            <Ionicons
              name="notifications-outline"
              size={26}
              color={colors["muted-foreground"]}
            />
          </View>
          <Text className="text-center text-base font-bold text-foreground">
            No notifications yet
          </Text>
          <Text className="text-center text-sm leading-5 text-muted-foreground">
            Updates about your results and attendance will show up here.
          </Text>
        </Card>
      ) : (
        notifications.map((notification) => (
          <NotificationCard
            key={notification.id}
            notification={notification}
            onPress={() => handleOpen(notification)}
          />
        ))
      )}
    </Screen>
  );
}
