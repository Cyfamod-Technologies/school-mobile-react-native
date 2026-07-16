import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { cardShadow } from "~/components/ui/card";
import { AssignmentStatusBadge } from "~/components/assignments/assignment-status-badge";
import { useThemeColors } from "~/lib/colors";
import {
  formatAssignmentDueDate,
  formatAssignmentDueDistance,
  getAssignmentStatus,
} from "~/features/assignments/utils";
import type { TeacherAssignment } from "~/features/assignments/types";

export function AssignmentCard({
  assignment,
  onPress,
}: {
  assignment: TeacherAssignment;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const progress = assignment.statistics.totalStudents
    ? Math.round(
        (assignment.statistics.submitted /
          assignment.statistics.totalStudents) *
          100,
      )
    : 0;

  return (
    <Pressable
      onPress={onPress}
      className="gap-4 rounded-[28px] bg-card p-5 active:opacity-80"
      style={cardShadow}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-2">
          <View className="flex-row items-center gap-2">
            <View className="bg-primary/15 rounded-full px-3 py-1.5">
              <Text className="text-xs font-bold text-foreground">
                {assignment.subject.name}
              </Text>
            </View>
            <AssignmentStatusBadge status={getAssignmentStatus(assignment)} />
          </View>
          <Text className="text-lg font-bold text-foreground" numberOfLines={2}>
            {assignment.title}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {assignment.context.className}
            {assignment.context.classArm
              ? ` · ${assignment.context.classArm}`
              : ""}
          </Text>
        </View>
        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-muted">
          <Ionicons
            name={
              assignment.contentType === "typed"
                ? "reader-outline"
                : "attach-outline"
            }
            size={20}
            color={colors.foreground}
          />
        </View>
      </View>

      <View className="flex-row items-center gap-3 rounded-[22px] bg-muted p-3">
        <Ionicons name="time-outline" size={19} color={colors.primary} />
        <View className="flex-1">
          <Text className="text-sm font-semibold text-foreground">
            {formatAssignmentDueDistance(assignment.dueAt)}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {formatAssignmentDueDate(assignment.dueAt)}
          </Text>
        </View>
      </View>

      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-semibold text-foreground">
            {assignment.statistics.submitted} of{" "}
            {assignment.statistics.totalStudents} submitted
          </Text>
          <Text className="text-xs font-bold text-primary">{progress}%</Text>
        </View>
        <View className="h-2 overflow-hidden rounded-full bg-muted">
          <View
            className="h-full rounded-full bg-primary"
            style={{ width: `${progress}%` }}
          />
        </View>
      </View>
    </Pressable>
  );
}
