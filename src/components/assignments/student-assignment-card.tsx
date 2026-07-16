import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "~/components/ui/card";
import { StudentAssignmentStatusBadge } from "~/components/assignments/student-assignment-status-badge";
import { useThemeColors } from "~/lib/colors";
import {
  formatAssignmentDate,
  formatAssignmentDueDate,
  formatAssignmentDueDistance,
  getStudentAssignmentStatus,
} from "~/features/assignments/utils";
import type { StudentAssignment } from "~/features/assignments/types";

export function StudentAssignmentCard({
  assignment,
  onPress,
}: {
  assignment: StudentAssignment;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const status = getStudentAssignmentStatus(assignment);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${assignment.title}`}
      className="active:opacity-80"
    >
      <Card className="gap-4 rounded-[28px] p-5">
        <View className="flex-row items-start justify-between gap-3">
          <View className="bg-primary/15 rounded-full px-3 py-1.5">
            <Text className="text-xs font-bold text-foreground">
              {assignment.subject.name}
            </Text>
          </View>
          <StudentAssignmentStatusBadge status={status} />
        </View>

        <View className="gap-1.5">
          <Text className="text-xl font-bold text-foreground">
            {assignment.title}
          </Text>
          <View className="flex-row items-center gap-2">
            <Ionicons
              name="person-outline"
              size={15}
              color={colors["muted-foreground"]}
            />
            <Text className="text-sm text-muted-foreground">
              {assignment.teacherName}
            </Text>
          </View>
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1 gap-1 rounded-[20px] bg-muted p-3">
            <Text className="text-xs text-muted-foreground">Assigned</Text>
            <Text className="text-sm font-semibold text-foreground">
              {formatAssignmentDate(assignment.assignedAt)}
            </Text>
          </View>
          <View className="flex-1 gap-1 rounded-[20px] bg-muted p-3">
            <Text className="text-xs text-muted-foreground">
              {formatAssignmentDueDistance(assignment.dueAt)}
            </Text>
            <Text className="text-sm font-semibold text-foreground">
              {formatAssignmentDueDate(assignment.dueAt)}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center justify-between border-t border-border pt-3">
          <Text className="text-xs text-muted-foreground">
            {assignment.context.className}
            {assignment.context.classArm
              ? ` · ${assignment.context.classArm}`
              : ""}
          </Text>
          <View className="flex-row items-center gap-1">
            <Text className="text-sm font-semibold text-foreground">
              View details
            </Text>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={colors.foreground}
            />
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
