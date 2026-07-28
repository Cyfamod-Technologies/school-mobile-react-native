import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { SectionCard } from "~/components/ui/section-card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select, type SelectOption } from "~/components/ui/select";
import { Modal } from "~/components/ui/modal";
import { Skeleton } from "~/components/ui/skeleton";
import { Card } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";
import { cn, getInitials } from "~/lib/utils/helpers";
import { StudentInfoSheet } from "~/features/staff-students/components/student-detail/student-info-sheet";
import { GuardianSheet } from "~/features/staff-students/components/student-detail/guardian-sheet";
import { ResultPinSheet } from "~/features/staff-students/components/student-detail/result-pin-sheet";
import {
  useGetStaffStudentDetail,
  useGetStaffStudents,
  useGetStudentSkillRatings,
  useGetStudentSkillTypes,
  useGetTermSummary,
  useSubmitStudentSkillRatings,
  useUpdateTermSummary,
} from "~/features/staff-students/hooks";
import { useSessions, useTerms } from "~/features/reference-data/hooks";
import { isAdminRole, useGetStaffDashboard } from "~/features/staff/hooks";
import { useGetResultPageSettings } from "~/features/school/hooks";
import type {
  StaffStudentDetail,
  StaffStudentFilters,
} from "~/features/staff-students/types";

const RATING_OPTIONS: SelectOption[] = [1, 2, 3, 4, 5].map((rating) => ({
  label: String(rating),
  value: String(rating),
}));

const toOptions = (items?: { id: string; name: string }[]): SelectOption[] =>
  (items ?? []).map((item) => ({ label: item.name, value: item.id }));

function StudentAvatar({
  fullName,
  imageUrl,
}: {
  fullName: string;
  imageUrl?: string;
}) {
  return (
    <View className="bg-primary/20 h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-card">
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          className="h-full w-full"
          resizeMode="cover"
        />
      ) : (
        <Text className="text-2xl font-bold text-foreground">
          {getInitials(fullName)}
        </Text>
      )}
    </View>
  );
}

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

interface EditableSheetProps {
  visible: boolean;
  title: string;
  description: string;
  children: React.ReactNode;
  editChildren: React.ReactNode;
  onClose: () => void;
}

function EditableSheet({
  visible,
  title,
  description,
  children,
  editChildren,
  onClose,
}: EditableSheetProps) {
  const [isEditing, setIsEditing] = useState(false);

  const handleClose = () => {
    setIsEditing(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      title={title}
      description={description}
      onClose={handleClose}
      footer={
        isEditing ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => setIsEditing(false)}
            >
              Cancel
            </Button>
            <Button className="flex-1" onPress={() => setIsEditing(false)}>
              Save changes
            </Button>
          </View>
        ) : (
          <Button onPress={() => setIsEditing(true)}>Edit</Button>
        )
      }
    >
      {isEditing ? editChildren : children}
    </Modal>
  );
}

function SkillsBehaviorSheet({
  visible,
  studentId,
  onClose,
}: {
  visible: boolean;
  studentId: string;
  onClose: () => void;
}) {
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const [draftRatings, setDraftRatings] = useState<Record<string, string>>({});
  const [baselineRatings, setBaselineRatings] = useState<
    Record<string, string>
  >({});

  const { data: sessions } = useSessions();
  const { data: terms } = useTerms(sessionId);
  const { data: skillTypes, isLoading: isLoadingSkillTypes } =
    useGetStudentSkillTypes(studentId, visible && ratingsOpen);
  const { data: existingRatings, isLoading: isLoadingRatings } =
    useGetStudentSkillRatings(
      { studentId, sessionId, termId },
      visible && ratingsOpen && !!sessionId && !!termId,
    );
  const { mutate: submitRatings, isPending: isSavingRatings } =
    useSubmitStudentSkillRatings();

  const ratingsBySkill = useMemo(() => {
    const map = new Map(
      (existingRatings ?? []).map((rating) => [rating.skillTypeId, rating]),
    );
    return map;
  }, [existingRatings]);

  const groupedSkillTypes = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof skillTypes>>();
    for (const skillType of skillTypes ?? []) {
      const group = groups.get(skillType.category) ?? [];
      group.push(skillType);
      groups.set(skillType.category, group);
    }
    return Array.from(groups.entries());
  }, [skillTypes]);

  const changedRatings = useMemo(
    () =>
      (skillTypes ?? [])
        .filter((skillType) => {
          const next = draftRatings[skillType.id] ?? "";
          const previous = baselineRatings[skillType.id] ?? "";
          return next !== "" && next !== previous;
        })
        .map((skillType) => ({
          skillTypeId: skillType.id,
          ratingValue: Number(draftRatings[skillType.id]),
          ratingId: ratingsBySkill.get(skillType.id)?.id,
        })),
    [baselineRatings, draftRatings, ratingsBySkill, skillTypes],
  );

  useEffect(() => {
    if (!visible) {
      setRatingsOpen(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!ratingsOpen || !skillTypes || !existingRatings) return;

    const next: Record<string, string> = {};
    for (const skillType of skillTypes) {
      const rating = ratingsBySkill.get(skillType.id);
      next[skillType.id] = rating ? String(rating.ratingValue) : "";
    }
    setDraftRatings(next);
    setBaselineRatings(next);
  }, [existingRatings, ratingsBySkill, ratingsOpen, skillTypes]);

  const canOpenRatings = !!sessionId && !!termId;
  const canSubmitRatings = changedRatings.length > 0;

  const handleClose = () => {
    setRatingsOpen(false);
    onClose();
  };

  const handleSubmitRatings = () => {
    if (!canSubmitRatings) return;
    submitRatings(
      {
        studentId,
        sessionId,
        termId,
        ratings: changedRatings,
      },
      {
        onSuccess: () => {
          const next = { ...baselineRatings };
          for (const rating of changedRatings) {
            next[rating.skillTypeId] = String(rating.ratingValue);
          }
          setBaselineRatings(next);
        },
      },
    );
  };

  return (
    <Modal
      visible={visible}
      title="Skills & behaviour"
      description="Session and term skill ratings for this student."
      onClose={handleClose}
      footer={
        ratingsOpen ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => setRatingsOpen(false)}
            >
              Back
            </Button>
            <Button
              className="flex-1"
              disabled={!canSubmitRatings}
              loading={isSavingRatings}
              onPress={handleSubmitRatings}
            >
              Submit ratings
            </Button>
          </View>
        ) : (
          <Button
            disabled={!canOpenRatings}
            onPress={() => setRatingsOpen(true)}
          >
            Open Skill Ratings
          </Button>
        )
      }
    >
      {!ratingsOpen ? (
        <View className="gap-4">
          <View className="gap-3">
            <Select
              label="Session"
              value={sessionId}
              onValueChange={(value) => {
                setSessionId(value);
                setTermId("");
              }}
              options={toOptions(sessions)}
              placeholder="Select session"
            />
            <Select
              label="Term"
              value={termId}
              onValueChange={setTermId}
              options={toOptions(terms)}
              placeholder="Select term"
              disabled={!sessionId}
            />
          </View>
        </View>
      ) : isLoadingSkillTypes || isLoadingRatings ? (
        <View className="gap-3">
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
        </View>
      ) : groupedSkillTypes.length === 0 ? (
        <ProfileInfoRow
          label="Skill ratings"
          value=""
          icon="sparkles-outline"
          emptyLabel="No skills configured"
        />
      ) : (
        <View className="gap-5">
          {groupedSkillTypes.map(([category, skills]) => (
            <View key={category} className="gap-3">
              <Text className="text-lg font-bold text-foreground">
                {category}
              </Text>
              <View className="gap-2">
                {skills.map((skill) => (
                  <View
                    key={skill.id}
                    className="gap-3 rounded-3xl bg-muted px-4 py-3"
                  >
                    <View className="gap-0.5">
                      <Text className="text-xs text-muted-foreground">
                        Skill
                      </Text>
                      <Text className="text-base font-semibold text-foreground">
                        {skill.name}
                      </Text>
                    </View>
                    <Select
                      label="Rating"
                      value={draftRatings[skill.id] ?? ""}
                      onValueChange={(value) =>
                        setDraftRatings((current) => ({
                          ...current,
                          [skill.id]: value,
                        }))
                      }
                      options={RATING_OPTIONS}
                      placeholder="---"
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
    </Modal>
  );
}

function AttendanceSheet({
  visible,
  summary,
  onClose,
}: {
  visible: boolean;
  summary?: StaffStudentDetail["attendanceSummary"];
  onClose: () => void;
}) {
  const [presentCount, setPresentCount] = useState(
    summary ? String(summary.presentCount) : "",
  );
  const [absentCount, setAbsentCount] = useState(
    summary ? String(summary.absentCount) : "",
  );

  return (
    <EditableSheet
      visible={visible}
      title="Attendance"
      description="Recorded and manual attendance for this student."
      onClose={onClose}
      editChildren={
        <View className="gap-3">
          <Input
            label="Days present"
            value={presentCount}
            onChangeText={setPresentCount}
            keyboardType="numeric"
            placeholder="0"
          />
          <Input
            label="Days absent"
            value={absentCount}
            onChangeText={setAbsentCount}
            keyboardType="numeric"
            placeholder="0"
          />
        </View>
      }
    >
      <ProfileInfoRow
        label="Days present"
        value={presentCount}
        icon="checkmark-done-outline"
      />
      <ProfileInfoRow
        label="Days absent"
        value={absentCount}
        icon="close-circle-outline"
      />
    </EditableSheet>
  );
}

function TermCommentsSheet({
  visible,
  studentId,
  currentSessionId,
  currentTermId,
  onClose,
}: {
  visible: boolean;
  studentId: string;
  currentSessionId?: string;
  currentTermId?: string;
  onClose: () => void;
}) {
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [classTeacherComment, setClassTeacherComment] = useState("");
  const [principalComment, setPrincipalComment] = useState("");

  const { data: sessions } = useSessions();
  const { data: terms } = useTerms(sessionId);
  // `comment_mode` is a school-wide toggle (`/settings/result-page`): "range"
  // means comments are auto-derived from the grading scale and read-only
  // here; "manual" means staff type them directly.
  const { data: resultPageSettings } = useGetResultPageSettings(visible);
  const isAutomaticMode = resultPageSettings?.commentMode === "range";

  const { data: termSummary, isLoading: isLoadingSummary } = useGetTermSummary(
    { studentId, sessionId, termId },
    visible && !!sessionId && !!termId,
  );
  const { mutate: saveTermSummary, isPending: isSaving } =
    useUpdateTermSummary();

  // Default to the student's current session/term whenever the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setSessionId(currentSessionId ?? "");
    setTermId(currentTermId ?? "");
  }, [visible, currentSessionId, currentTermId]);

  // Sync local draft state whenever a (session, term) pair's summary loads.
  useEffect(() => {
    if (!termSummary) return;
    setClassTeacherComment(termSummary.classTeacherComment);
    setPrincipalComment(termSummary.principalComment);
  }, [termSummary]);

  const handleClose = () => {
    setSessionId("");
    setTermId("");
    onClose();
  };

  const canSave = !isAutomaticMode && !!sessionId && !!termId;

  const handleSave = () => {
    if (!canSave) return;
    saveTermSummary({
      studentId,
      sessionId,
      termId,
      classTeacherComment,
      principalComment,
    });
  };

  return (
    <Modal
      visible={visible}
      title="Term comments"
      description="Class teacher and principal comments for the selected term."
      onClose={handleClose}
      footer={
        isAutomaticMode ? undefined : (
          <Button disabled={!canSave} loading={isSaving} onPress={handleSave}>
            Save comments
          </Button>
        )
      }
    >
      <View className="gap-3">
        <Select
          label="Session"
          value={sessionId}
          onValueChange={(value) => {
            setSessionId(value);
            setTermId("");
          }}
          options={toOptions(sessions)}
          placeholder="Select session"
        />
        <Select
          label="Term"
          value={termId}
          onValueChange={setTermId}
          options={toOptions(terms)}
          placeholder="Select term"
          disabled={!sessionId}
        />
      </View>

      {!sessionId || !termId ? (
        <ProfileInfoRow
          label="Term comments"
          value=""
          icon="chatbubbles-outline"
          emptyLabel="Select a session and term to view comments"
        />
      ) : isLoadingSummary ? (
        <View className="gap-3">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </View>
      ) : (
        <View className="gap-3">
          <Input
            label="Class teacher's comment"
            value={classTeacherComment}
            onChangeText={setClassTeacherComment}
            placeholder="Add class teacher comment"
            multiline
            editable={!isAutomaticMode}
          />
          <Input
            label="Principal's comment"
            value={principalComment}
            onChangeText={setPrincipalComment}
            placeholder="Add principal comment"
            multiline
            editable={!isAutomaticMode}
          />
          {isAutomaticMode && (
            <View className="bg-primary/10 rounded-2xl px-4 py-3">
              <Text className="text-xs text-primary">
                Automatic comment mode is active. These comments are generated
                from the student&apos;s average score and cannot be edited here.
              </Text>
            </View>
          )}
        </View>
      )}
    </Modal>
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
  // The next step is the primary action, so it only gets the filled amber
  // treatment while there is somewhere to go — the disabled end of the list
  // stays outlined instead of a washed-out primary slab.
  const isFilled = isNext && !!student;

  const chevron = (
    <Ionicons
      name={isNext ? "chevron-forward" : "chevron-back"}
      size={18}
      color={isFilled ? colors["primary-foreground"] : colors.foreground}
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
        isFilled ? "bg-primary" : "border border-border",
        !student && "opacity-50",
      )}
    >
      {!isNext && chevron}
      <View className={cn("flex-1 gap-0.5", isNext && "items-end")}>
        <Text
          className={cn(
            "text-[11px] font-semibold uppercase tracking-wide",
            isFilled
              ? "text-primary-foreground opacity-70"
              : "text-muted-foreground",
          )}
        >
          {isNext ? "Next" : "Previous"}
        </Text>
        <Text
          className={cn(
            "text-sm font-semibold",
            isFilled ? "text-primary-foreground" : "text-foreground",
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

  const currentIndex = (students ?? []).findIndex(
    (student) => student.id === currentStudentId,
  );

  if (!students || currentIndex === -1 || students.length <= 1) return null;

  const previousStudent =
    currentIndex > 0 ? students[currentIndex - 1] : undefined;
  const nextStudent =
    currentIndex < students.length - 1 ? students[currentIndex + 1] : undefined;

  const goToStudent = (id: string) => {
    router.replace({
      pathname: "/students/[studentId]",
      params: {
        studentId: id,
        search: filters.search ?? "",
        sessionId: filters.sessionId ?? "",
        classId: filters.classId ?? "",
        classArmId: filters.classArmId ?? "",
      },
    } as unknown as Parameters<typeof router.replace>[0]);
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
  const { studentId, search, sessionId, classId, classArmId } =
    useLocalSearchParams<{
      studentId: string;
      search?: string;
      sessionId?: string;
      classId?: string;
      classArmId?: string;
    }>();
  const { data: student, isLoading } = useGetStaffStudentDetail(
    studentId ?? "",
  );
  const { data: staffDashboard } = useGetStaffDashboard();
  const isAdmin = isAdminRole(staffDashboard?.profile.role ?? "");

  const filters: StaffStudentFilters = useMemo(
    () => ({
      search: search || undefined,
      sessionId: sessionId || undefined,
      classId: classId || undefined,
      classArmId: classArmId || undefined,
    }),
    [search, sessionId, classId, classArmId],
  );

  if (isLoading || !student) {
    return <LoadingState />;
  }

  return (
    <Screen
      variant="detail"
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="items-center gap-3">
        <StudentAvatar
          fullName={student.fullName}
          imageUrl={student.profileImageUrl}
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
        visible={openSection === "skills-behaviour"}
        onClose={() => setOpenSection(null)}
      />
      <AttendanceSheet
        summary={student.attendanceSummary}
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
