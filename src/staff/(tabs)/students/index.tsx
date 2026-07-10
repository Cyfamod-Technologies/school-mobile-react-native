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
import type { StaffStudentDetail } from "~/features/staff-students/types";

const SESSION_OPTIONS: SelectOption[] = [
  { label: "2024/2025", value: "2024/2025" },
];

const CLASS_OPTIONS: SelectOption[] = [
  { label: "All Classes", value: "" },
  { label: "Primary 3", value: "Primary 3" },
  { label: "SS 1", value: "SS 1" },
  { label: "SS 2", value: "SS 2" },
  { label: "SS 3", value: "SS 3" },
];

const CLASS_ARM_OPTIONS: SelectOption[] = [
  { label: "None", value: "" },
  { label: "Main", value: "Main" },
  { label: "A", value: "A" },
  { label: "B", value: "B" },
];

function StudentRow({ student }: { student: StaffStudentDetail }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/students/[admissionNumber]",
          params: { admissionNumber: student.admissionNumber },
        } as Parameters<typeof router.push>[0])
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
  const [session, setSession] = useState("2024/2025");
  const [classFilter, setClassFilter] = useState("");
  const [classArm, setClassArm] = useState("");

  const filters = useMemo(
    () => ({
      search: search || undefined,
      session: session || undefined,
      class: classFilter || undefined,
      classArm: classArm || undefined,
    }),
    [search, session, classFilter, classArm],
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

      <Card className="gap-4 rounded-[28px] p-5">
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
              value={session}
              onValueChange={setSession}
              options={SESSION_OPTIONS}
            />
            <Select
              className="flex-1"
              label="Class"
              value={classFilter}
              onValueChange={setClassFilter}
              options={CLASS_OPTIONS}
            />
          </View>
          <Select
            label="Class Arm"
            value={classArm}
            onValueChange={setClassArm}
            options={CLASS_ARM_OPTIONS}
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
            keyExtractor={(item) => item.admissionNumber}
            scrollEnabled={false}
            ItemSeparatorComponent={() => <View className="h-3" />}
            renderItem={({ item }) => <StudentRow student={item} />}
          />
        </View>
      )}
    </Screen>
  );
}
