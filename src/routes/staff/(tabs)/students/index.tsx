import { useMemo, useState } from "react";
import { View, Text, Pressable, FlatList } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Input } from "~/components/ui/input";
import { Select, type SelectOption } from "~/components/ui/select";
// Only used by the commented-out student status badge below.
// import { Badge } from "~/components/ui/badge";
import { Card, cardShadow } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { AlertModal } from "~/components/ui/alert-modal";
import { useDebouncedValue } from "~/hooks/use-debounced-value";
import { useThemeColors } from "~/lib/colors";
import { getInitials } from "~/lib/utils/helpers";
import { useGetStaffStudents } from "~/features/staff-students/hooks";
import {
  CLASS_TEACHER_ONLY_NOTICE,
  useCanAccessStudentDetails,
  useCurrentAcademicPeriod,
} from "~/features/staff/hooks";
import { useClassArms, useClasses } from "~/features/reference-data/hooks";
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
  canAccess,
  onBlocked,
}: {
  student: StaffStudentDetail;
  filters: StaffStudentFilters;
  canAccess: (student: StaffStudentDetail) => boolean;
  onBlocked: (student: StaffStudentDetail) => void;
}) {
  const colors = useThemeColors();

  const handlePress = () => {
    if (!canAccess(student)) {
      onBlocked(student);
      return;
    }
    router.push({
      pathname: "/students/[studentId]",
      params: {
        studentId: student.id,
        search: filters.search ?? "",
        sessionId: filters.sessionId ?? "",
        classId: filters.classId ?? "",
        classArmId: filters.classArmId ?? "",
      },
    } as unknown as Parameters<typeof router.push>[0]);
  };

  return (
    <Pressable
      onPress={handlePress}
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
      {/* Staff and admins don't need a student's active status surfaced here.
          Kept for when/if it's wanted back. */}
      {/* <Badge
        label={student.status}
        variant={student.status === "Active" ? "success" : "outline"}
      /> */}
      <Ionicons
        name="chevron-forward"
        size={16}
        color={colors["muted-foreground"]}
      />
    </Pressable>
  );
}

export default function StudentsListScreen() {
  // The filters live in the route's params rather than local state, so they
  // survive navigating into a student and back, and the detail screen can read
  // the same values it was handed.
  const {
    search = "",
    classId = "",
    classArmId = "",
  } = useLocalSearchParams<{
    search?: string;
    classId?: string;
    classArmId?: string;
  }>();
  // The session isn't a filter the user picks — the roster is always the
  // school's current session, shown read-only so it's clear what's in scope.
  const { sessionId, sessionName } = useCurrentAcademicPeriod();
  const { data: classes } = useClasses();
  const { data: arms } = useClassArms(classId);

  // Only the free-text field needs debouncing — the selects change one step at
  // a time, so they can hit the API straight away.
  const debouncedSearch = useDebouncedValue(search);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      sessionId: sessionId || undefined,
      classId: classId || undefined,
      classArmId: classArmId || undefined,
    }),
    [debouncedSearch, sessionId, classId, classArmId],
  );

  const { data, isLoading } = useGetStaffStudents(filters);
  const { canAccess } = useCanAccessStudentDetails();
  const [blockedStudent, setBlockedStudent] =
    useState<StaffStudentDetail | null>(null);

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

      <Card className="gap-4 rounded-28 p-5">
        <Input
          placeholder="Search students..."
          value={search}
          onChangeText={(value) => router.setParams({ search: value })}
        />

        <View className="gap-3">
          <View className="flex-row gap-3">
            <Input
              containerClassName="flex-1"
              label="Current session"
              value={sessionName || "Not set"}
              editable={false}
              accessibilityLabel="Current session"
            />
            <Select
              className="flex-1"
              label="Class"
              value={classId}
              // A new class invalidates whichever arm was picked under the old
              // one, so both params move together.
              onValueChange={(value) =>
                router.setParams({ classId: value, classArmId: "" })
              }
              options={toOptions(classes, "All Classes")}
            />
          </View>
          <Select
            label="Class Arm"
            value={classArmId}
            onValueChange={(value) => router.setParams({ classArmId: value })}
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
              <StudentRow
                student={item}
                filters={filters}
                canAccess={canAccess}
                onBlocked={setBlockedStudent}
              />
            )}
          />
        </View>
      )}

      <AlertModal
        visible={!!blockedStudent}
        icon={CLASS_TEACHER_ONLY_NOTICE.icon}
        title={CLASS_TEACHER_ONLY_NOTICE.title}
        description={CLASS_TEACHER_ONLY_NOTICE.description}
        actionLabel="OK"
        onAction={() => setBlockedStudent(null)}
        onClose={() => setBlockedStudent(null)}
      />
    </Screen>
  );
}
