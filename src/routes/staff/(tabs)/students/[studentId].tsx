import { Image, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Screen } from "~/components/screen";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { Card } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import { getInitials } from "~/lib/utils/helpers";
import { useGetStaffStudentDetail } from "~/features/staff-students/hooks";
import type { StaffStudentDetail } from "~/features/staff-students/types";

function SubjectChip({ subject }: { subject: string }) {
  return (
    <View className="rounded-full bg-muted px-3 py-2">
      <Text className="text-xs font-semibold text-foreground">{subject}</Text>
    </View>
  );
}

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

function AcademicSummaryCard({ student }: { student: StaffStudentDetail }) {
  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">
        Academic summary
      </Text>
      <ProfileInfoRow
        label="Class"
        value={`${student.class} ${student.classArm}`}
        icon="school-outline"
      />
      <ProfileInfoRow
        label="Session"
        value={student.session}
        icon="calendar-outline"
      />
      {student.term ? (
        <ProfileInfoRow label="Term" value={student.term} icon="book-outline" />
      ) : null}
      <ProfileInfoRow
        label="Admission number"
        value={student.admissionNumber}
        icon="id-card-outline"
      />
      <ProfileInfoRow
        label="Status"
        value={student.status}
        icon="checkmark-circle-outline"
      />
    </Card>
  );
}

function ContactInfoCard({ student }: { student: StaffStudentDetail }) {
  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">
        Contact information
      </Text>
      <ProfileInfoRow label="Email" value={student.email} icon="mail-outline" />
      <ProfileInfoRow label="Phone" value={student.phone} icon="call-outline" />
      <ProfileInfoRow
        label="Address"
        value={student.address}
        icon="home-outline"
      />
    </Card>
  );
}

function ParentGuardianCard({ student }: { student: StaffStudentDetail }) {
  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">
        Parent / Guardian
      </Text>
      <ProfileInfoRow
        label="Linked parent"
        value={student.parentName}
        icon="person-outline"
        emptyLabel="Not linked"
      />
      <ProfileInfoRow
        label="Guardian"
        value={student.guardianName}
        icon="people-outline"
      />
      <ProfileInfoRow
        label="Guardian phone"
        value={student.guardianPhone}
        icon="call-outline"
      />
    </Card>
  );
}

function SubjectsCard({ subjects }: { subjects: string[] }) {
  if (subjects.length === 0) return null;

  return (
    <Card className="gap-4 rounded-[28px] p-5">
      <View className="flex-row items-start justify-between gap-4">
        <View className="flex-1 gap-1">
          <Text className="text-xl font-bold text-foreground">Subjects</Text>
          <Text className="text-sm text-muted-foreground">
            Subjects for the student&apos;s current class and arm.
          </Text>
        </View>
        <View className="bg-primary/15 rounded-full px-3 py-1.5">
          <Text className="text-xs font-bold text-foreground">
            {subjects.length} total
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {subjects.map((subject) => (
          <SubjectChip key={subject} subject={subject} />
        ))}
      </View>
    </Card>
  );
}

function AttendanceCard({
  summary,
}: {
  summary: NonNullable<StaffStudentDetail["attendanceSummary"]>;
}) {
  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">Attendance</Text>
      <ProfileInfoRow
        label="Attendance rate"
        value={`${summary.percentage}%`}
        icon="pie-chart-outline"
      />
      <ProfileInfoRow
        label="Present"
        value={String(summary.presentCount)}
        icon="checkmark-done-outline"
      />
      <ProfileInfoRow
        label="Absent"
        value={String(summary.absentCount)}
        icon="close-circle-outline"
      />
      {summary.lastMarkedAt ? (
        <ProfileInfoRow
          label="Last marked"
          value={summary.lastMarkedAt}
          icon="time-outline"
        />
      ) : null}
    </Card>
  );
}

function NotesCard({
  notes,
}: {
  notes: NonNullable<StaffStudentDetail["notes"]>;
}) {
  if (notes.length === 0) return null;

  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <Text className="text-xl font-bold text-foreground">Notes</Text>
      {notes.map((note, index) => (
        <ProfileInfoRow
          key={`${note.label}-${index}`}
          label={note.label}
          value={note.value}
          icon="information-circle-outline"
        />
      ))}
    </Card>
  );
}

export default function StudentDetailScreen() {
  const { studentId } = useLocalSearchParams<{
    studentId: string;
  }>();
  const { data: student, isLoading } = useGetStaffStudentDetail(
    studentId ?? "",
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

      <AcademicSummaryCard student={student} />
      <ContactInfoCard student={student} />
      <ParentGuardianCard student={student} />

      {student.subjects && student.subjects.length > 0 ? (
        <SubjectsCard subjects={student.subjects} />
      ) : null}

      {student.attendanceSummary ? (
        <AttendanceCard summary={student.attendanceSummary} />
      ) : null}

      {student.notes && student.notes.length > 0 ? (
        <NotesCard notes={student.notes} />
      ) : null}
    </Screen>
  );
}
