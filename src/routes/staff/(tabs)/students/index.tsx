import { useMemo, useState } from "react";
import { View, Text, Pressable, FlatList } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Input } from "~/components/ui/input";
import { Select, type SelectOption } from "~/components/ui/select";
import { Badge } from "~/components/ui/badge";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { getInitials } from "~/lib/utils/helpers";
import { useGetStaffStudents } from "~/features/staff-students/hooks";
import {
  useClassArms,
  useClasses,
  useSessions,
} from "~/features/reference-data/hooks";
import type {
  StaffStudentDetail,
  StaffStudentFilters,
} from "~/features/staff-students/types";

const toOptions = (
  items: { id: string; name: string }[] | undefined,
  emptyLabel: string,
): SelectOption[] => [
  { label: emptyLabel, value: "" },
  ...(items ?? []).map((item) => ({ label: item.name, value: item.id })),
];

function StudentRow({
  student,
  filters,
}: {
  student: StaffStudentDetail;
  filters: StaffStudentFilters;
}) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/students/[studentId]",
          params: {
            studentId: student.id,
            search: filters.search ?? "",
            sessionId: filters.sessionId ?? "",
            classId: filters.classId ?? "",
            classArmId: filters.classArmId ?? "",
          },
        } as unknown as Parameters<typeof router.push>[0])
      }
      className="flex-row items-center gap-3 rounded-[24px] bg-card p-4 active:opacity-70"
      style={cardShadow}
    >
      <View className="bg-primary/15 h-11 w-11 items-center justify-center rounded-full">
        <Text className="text-sm font-bold text-primary">
          {getInitials(student.fullName)}
        </Text>
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-foreground">
          {student.fullName}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {student.admissionNumber} · {student.class} {student.classArm}
        </Text>
        <Text className="text-xs text-muted-foreground">
          Parent: {student.parentName ?? "N/A"}
        </Text>
      </View>
      <Badge
        label={student.status}
        variant={student.status === "Active" ? "success" : "outline"}
      />
      <Ionicons
        name="chevron-forward"
        size={16}
        color={colors["muted-foreground"]}
      />
    </Pressable>
  );
}

export default function StudentsListScreen() {
  const [search, setSearch] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [classArmId, setClassArmId] = useState("");
  const { data: sessions } = useSessions();
  const { data: classes } = useClasses();
  const { data: arms } = useClassArms(classId);

  const filters = useMemo(
    () => ({
      search: search || undefined,
      sessionId: sessionId || undefined,
      classId: classId || undefined,
      classArmId: classArmId || undefined,
    }),
    [search, sessionId, classId, classArmId],
  );

  const { data, isLoading } = useGetStaffStudents(filters);

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 16 }}
      className="bg-muted"
    >
      <View className="gap-1">
        <Text className="text-3xl font-bold text-foreground">Students</Text>
        <Text className="text-sm text-muted-foreground">
          View and search students in your assigned classes.
        </Text>
      </View>

      <Card className="rounded-28 gap-4 p-5">
        <Input
          placeholder="Search students..."
          value={search}
          onChangeText={setSearch}
        />

        <View className="gap-3">
          <View className="flex-row gap-3">
            <Select
              className="flex-1"
              label="Session"
              value={sessionId}
              onValueChange={setSessionId}
              options={toOptions(sessions, "All Sessions")}
            />
            <Select
              className="flex-1"
              label="Class"
              value={classId}
              onValueChange={(value) => {
                setClassId(value);
                setClassArmId("");
              }}
              options={toOptions(classes, "All Classes")}
            />
          </View>
          <Select
            label="Class Arm"
            value={classArmId}
            onValueChange={setClassArmId}
            options={toOptions(arms, "All Arms")}
            disabled={!classId}
          />
        </View>
      </Card>

      {isLoading ? (
        <View className="gap-3">
          <Skeleton className="h-20 rounded-[24px]" />
          <Skeleton className="h-20 rounded-[24px]" />
          <Skeleton className="h-20 rounded-[24px]" />
        </View>
      ) : !data || data.length === 0 ? (
        <Card className="rounded-[28px]">
          <Text className="text-center text-sm text-muted-foreground">
            No students match these filters.
          </Text>
        </Card>
      ) : (
        <View className="gap-3">
          <Text className="text-xs text-muted-foreground">
            Showing {data.length} student{data.length === 1 ? "" : "s"}
          </Text>
          <FlatList
            data={data}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            ItemSeparatorComponent={() => <View className="h-3" />}
            renderItem={({ item }) => (
              <StudentRow student={item} filters={filters} />
            )}
          />
        </View>
      )}
    </Screen>
  );
}
