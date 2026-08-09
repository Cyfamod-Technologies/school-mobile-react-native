import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Avatar } from "~/components/ui/avatar";
import { SectionCard } from "~/components/ui/section-card";
import { Skeleton } from "~/components/ui/skeleton";
import { Card } from "~/components/ui/card";
import { AlertModal } from "~/components/ui/alert-modal";
import { useThemeColors } from "~/lib/colors";
import { cn } from "~/lib/utils/helpers";
import {
  SkillsBehaviorSheet,
  GuardianSheet,
  StudentInfoSheet,
  ResultPinSheet,
  AttendanceSheet,
  TermCommentsSheet,
} from "~/features/staff-students/components/student-detail";
import {
  useGetStaffStudentDetail,
  useGetStaffStudents,
} from "~/features/staff-students/hooks";
import {
  CLASS_TEACHER_ONLY_NOTICE,
  useCanAccessStudentDetails,
  useCurrentAcademicPeriod,
  useIsAdmin,
} from "~/features/staff/hooks";
import type { StaffStudentFilters } from "~/features/staff-students/types";

function LoadingState() {
  return (
    <Screen
      variant="detail"
      contentContainerStyle={{ gap: 22 }}
      className="bg-muted"
    >
      <View className="items-center gap-3">
        <Skeleton className="h-24 w-24 rounded-full" />
        <Skeleton className="h-5 w-40 rounded-lg" />
        <Skeleton className="h-4 w-28 rounded-lg" />
      </View>
      <Skeleton className="h-44 rounded-[28px]" />
      <Skeleton className="h-44 rounded-[28px]" />
    </Screen>
  );
}

function StudentNavStep({
  direction,
  student,
  onPress,
}: {
  direction: "previous" | "next";
  student?: { id: string; fullName: string };
  onPress: (id: string) => void;
}) {
  const colors = useThemeColors();
  const isNext = direction === "next";
  // Both steps are filled while there is somewhere to go — amber primary
  // forward, the auth purple back. A dead end drops to the outlined style
  // instead of a washed-out colour slab.
  const isFilled = !!student;
  const fillClass = isNext ? "bg-primary" : "bg-authBackground";
  const filledTextClass = isNext ? "text-primary-foreground" : "text-white";

  const chevron = (
    <Ionicons
      name={isNext ? "chevron-forward" : "chevron-back"}
      size={18}
      color={
        isFilled
          ? isNext
            ? colors["primary-foreground"]
            : "#FFFFFF"
          : colors.foreground
      }
    />
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        student
          ? `${isNext ? "Next" : "Previous"} student, ${student.fullName}`
          : `No ${direction} student`
      }
      disabled={!student}
      onPress={() => student && onPress(student.id)}
      className={cn(
        "flex-row items-center gap-3 rounded-[20px] px-4 py-3",
        isFilled ? fillClass : "border border-border opacity-50",
      )}
    >
      {!isNext && chevron}
      <View className={cn("flex-1 gap-0.5", isNext && "items-end")}>
        <Text
          className={cn(
            "text-[11px] font-semibold uppercase tracking-wide",
            isFilled
              ? cn(filledTextClass, "opacity-70")
              : "text-muted-foreground",
          )}
        >
          {isNext ? "Next" : "Previous"}
        </Text>
        <Text
          className={cn(
            "text-sm font-semibold",
            isFilled ? filledTextClass : "text-foreground",
          )}
          numberOfLines={1}
        >
          {student?.fullName ?? (isNext ? "End of list" : "Start of list")}
        </Text>
      </View>
      {isNext && chevron}
    </Pressable>
  );
}

function StudentNavigationCard({
  filters,
  currentStudentId,
}: {
  filters: StaffStudentFilters;
  currentStudentId: string;
}) {
  const { data: students } = useGetStaffStudents(filters);
  const { canAccess } = useCanAccessStudentDetails();
  const [blocked, setBlocked] = useState(false);

  const currentIndex = (students ?? []).findIndex(
    (student) => student.id === currentStudentId,
  );

  if (!students || currentIndex === -1 || students.length <= 1) return null;

  const previousStudent =
    currentIndex > 0 ? students[currentIndex - 1] : undefined;
  const nextStudent =
    currentIndex < students.length - 1 ? students[currentIndex + 1] : undefined;

  const goToStudent = (id: string) => {
    const target = students.find((student) => student.id === id);
    if (target && !canAccess(target)) {
      setBlocked(true);
      return;
    }
    // setParams (not push/replace) updates the current screen's params in
    // place — no new stack entry, so no slide transition. The studentId
    // change alone is enough to re-trigger the detail query and fall back
    // to the loading skeleton below while the new student loads.
    router.setParams({
      studentId: id,
      search: filters.search ?? "",
      classId: filters.classId ?? "",
      classArmId: filters.classArmId ?? "",
    });
  };

  return (
    <Card className="gap-4 rounded-[28px] p-5">
      <View className="gap-1">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-lg font-bold text-foreground">
            Student navigation
          </Text>
          <View className="rounded-full bg-muted px-2.5 py-1">
            <Text className="text-[11px] font-semibold text-muted-foreground">
              {currentIndex + 1} of {students.length}
            </Text>
          </View>
        </View>
        <Text className="text-sm text-muted-foreground">
          Move through your filtered list.
        </Text>
      </View>

      <View className="gap-3">
        <StudentNavStep
          direction="previous"
          student={previousStudent}
          onPress={goToStudent}
        />
        <StudentNavStep
          direction="next"
          student={nextStudent}
          onPress={goToStudent}
        />
      </View>

      <AlertModal
        visible={blocked}
        icon={CLASS_TEACHER_ONLY_NOTICE.icon}
        title={CLASS_TEACHER_ONLY_NOTICE.title}
        description={CLASS_TEACHER_ONLY_NOTICE.description}
        actionLabel="OK"
        onAction={() => setBlocked(false)}
        onClose={() => setBlocked(false)}
      />
    </Card>
  );
}

export default function StudentDetailScreen() {
  const [openSection, setOpenSection] = useState<
    | "student-information"
    | "guardian"
    | "skills-behaviour"
    | "attendance"
    | "term-comments"
    | "result-pin"
    | null
  >(null);
  const { studentId, search, classId, classArmId } = useLocalSearchParams<{
    studentId: string;
    search?: string;
    classId?: string;
    classArmId?: string;
  }>();
  // Only the student-navigation card below needs this — it re-runs the list
  // query, which is session-scoped. Read live rather than off the route
  // params so it matches the list screen's own filters exactly and shares
  // its cache entry instead of keying a parallel one.
  const { sessionId } = useCurrentAcademicPeriod();
  const {
    data: student,
    isLoading,
    isError,
  } = useGetStaffStudentDetail(studentId ?? "");
  const isAdmin = useIsAdmin();
  const { canAccess, isCheckReady } = useCanAccessStudentDetails();

  const filters: StaffStudentFilters = useMemo(
    () => ({
      search: search || undefined,
      sessionId: sessionId || undefined,
      classId: classId || undefined,
      classArmId: classArmId || undefined,
    }),
    [search, sessionId, classId, classArmId],
  );

  // `isError` has to break the skeleton: without it a failed detail request
  // leaves `student` undefined with `isLoading` already false, and the screen
  // sits on the loading state forever instead of ever saying why.
  if (!isError && (isLoading || !student || !isCheckReady)) {
    return <LoadingState />;
  }

  // The API is the authority on class-teacher access, so a 403 lands here as a
  // failed request — report it as the access rule it is. Other failures get the
  // generic notice; the query provider has already toasted the detail.
  if (!student || !canAccess(student)) {
    const failedToLoad = !student;
    return (
      <Screen
        variant="detail"
        contentContainerStyle={{ gap: 22 }}
        className="bg-muted"
      >
        <AlertModal
          visible
          icon={
            failedToLoad
              ? "alert-circle-outline"
              : CLASS_TEACHER_ONLY_NOTICE.icon
          }
          title={
            failedToLoad
              ? "Couldn't open this student"
              : CLASS_TEACHER_ONLY_NOTICE.title
          }
          description={
            failedToLoad
              ? "We couldn't load this student's profile. Check your connection and try again. If it keeps happening, you may not have access to this student."
              : CLASS_TEACHER_ONLY_NOTICE.description
          }
          actionLabel="Go back"
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  return (
    <Screen
      variant="detail"
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="items-center gap-3">
        <Avatar
          value={student.fullName}
          src={student.profileImageUrl}
          className="h-24 w-24 border-4"
        />
        <View className="items-center gap-1">
          <Text className="text-xl font-bold text-foreground">
            {student.fullName}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {student.admissionNumber}
          </Text>
          {/* <Badge
            label={student.status}
            variant={student.status === "Active" ? "success" : "outline"}
          /> */}
        </View>
      </View>

      <StudentNavigationCard filters={filters} currentStudentId={student.id} />

      <SectionCard
        title="Student information"
        description="Biodata, academic placement, address, and care details."
        icon="person-circle-outline"
        onPress={() => setOpenSection("student-information")}
      />

      <SectionCard
        title="Guardian"
        description="Parent or guardian contact information."
        icon="people-outline"
        onPress={() => setOpenSection("guardian")}
      />

      <SectionCard
        title="Skills & behaviour"
        description="Session and term skill ratings for this student."
        icon="sparkles-outline"
        onPress={() => setOpenSection("skills-behaviour")}
      />

      <SectionCard
        title="Attendance"
        description="Recorded and manual attendance for this student."
        icon="calendar-number-outline"
        onPress={() => setOpenSection("attendance")}
      />

      <SectionCard
        title="Term comments"
        description="Class teacher and principal comments for the selected term."
        icon="chatbubbles-outline"
        onPress={() => setOpenSection("term-comments")}
      />

      {isAdmin && (
        <SectionCard
          title="Result PIN"
          description="Generate and manage result PINs for this student."
          icon="key-outline"
          onPress={() => setOpenSection("result-pin")}
        />
      )}

      <StudentInfoSheet
        student={student}
        visible={openSection === "student-information"}
        onClose={() => setOpenSection(null)}
      />
      <GuardianSheet
        student={student}
        visible={openSection === "guardian"}
        onClose={() => setOpenSection(null)}
      />
      <SkillsBehaviorSheet
        studentId={student.id}
        currentSessionId={student.currentSessionId}
        currentTermId={student.currentTermId}
        visible={openSection === "skills-behaviour"}
        onClose={() => setOpenSection(null)}
      />
      <AttendanceSheet
        studentId={student.id}
        currentSessionId={student.currentSessionId}
        currentTermId={student.currentTermId}
        visible={openSection === "attendance"}
        onClose={() => setOpenSection(null)}
      />
      <TermCommentsSheet
        studentId={student.id}
        currentSessionId={student.currentSessionId}
        currentTermId={student.currentTermId}
        visible={openSection === "term-comments"}
        onClose={() => setOpenSection(null)}
      />
      {isAdmin && (
        <ResultPinSheet
          studentId={student.id}
          visible={openSection === "result-pin"}
          onClose={() => setOpenSection(null)}
        />
      )}
    </Screen>
  );
}
