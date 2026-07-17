import { Text, View } from "react-native";
import { format, isValid, parseISO } from "date-fns";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { BottomSheetModal } from "~/components/ui/bottom-sheet-modal";
import type { StaffStudentDetail } from "~/features/staff-students/types";

interface StudentInfoSheetProps {
  student: StaffStudentDetail;
  visible: boolean;
  onClose: () => void;
}

function formatDisplayDate(value?: string) {
  if (!value) return undefined;

  const parsedDate = parseISO(value);
  return isValid(parsedDate) ? format(parsedDate, "d MMM yyyy") : value;
}

function InformationSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="text-lg font-bold text-foreground">{title}</Text>
        <Text className="text-sm text-muted-foreground">{description}</Text>
      </View>
      {/* <View className="flex-row flex-wrap gap-2">
        {Children.map(children, (child) => (
          <View className="w-[48%]">{child}</View>
        ))}
      </View> */}
      {children}
    </View>
  );
}

export function StudentInfoSheet({
  student,
  visible,
  onClose,
}: StudentInfoSheetProps) {
  const className = [student.class, student.classArm]
    .filter(Boolean)
    .join(" - ");

  return (
    <BottomSheetModal
      visible={visible}
      title="Student information"
      description={`Profile and school information for ${student.fullName}`}
      onClose={onClose}
    >
      <InformationSection
        title="Biodata"
        description="Personal information and background."
      >
        <ProfileInfoRow
          label="Gender"
          value={student.gender}
          icon="male-female-outline"
        />
        <ProfileInfoRow
          label="Date of birth"
          value={formatDisplayDate(student.dateOfBirth)}
          icon="calendar-outline"
        />
        <ProfileInfoRow
          label="Nationality"
          value={student.nationality}
          icon="flag-outline"
        />
        <ProfileInfoRow
          label="State of origin"
          value={student.stateOfOrigin}
          icon="map-outline"
        />
        <ProfileInfoRow
          label="LGA of origin"
          value={student.lgaOfOrigin}
          icon="navigate-outline"
        />
        <ProfileInfoRow
          label="Blood group"
          value={student.bloodGroup}
          icon="water-outline"
        />
      </InformationSection>

      <View className="my-2 h-px bg-border" />

      <InformationSection
        title="Academic information"
        description="Current placement and admission details."
      >
        <ProfileInfoRow
          label="Admission date"
          value={formatDisplayDate(student.admissionDate)}
          icon="calendar-outline"
        />
        <ProfileInfoRow label="Class" value={className} icon="school-outline" />
        <ProfileInfoRow
          label="Current session"
          value={student.session}
          icon="calendar-outline"
        />
        <ProfileInfoRow
          label="Current term"
          value={student.term}
          icon="book-outline"
        />
        <ProfileInfoRow
          label="Section"
          value={student.section}
          icon="grid-outline"
        />
        <ProfileInfoRow
          label="House"
          value={student.house}
          icon="home-outline"
        />
        <ProfileInfoRow
          label="Club"
          value={student.club}
          icon="ribbon-outline"
        />
      </InformationSection>

      <View className="my-2 h-px bg-border" />

      <InformationSection
        title="Contact & care"
        description="Family contact, address, and medical information."
      >
        <ProfileInfoRow
          label="Parent / guardian"
          value={student.parentName ?? student.guardianName}
          icon="people-outline"
          emptyLabel="Not linked"
        />
        <ProfileInfoRow
          label="Parent phone"
          value={student.parentPhone ?? student.guardianPhone}
          icon="call-outline"
        />
        <ProfileInfoRow
          label="Student email"
          value={student.email}
          icon="mail-outline"
        />
        <ProfileInfoRow
          label="Student phone"
          value={student.phone}
          icon="call-outline"
        />
        <ProfileInfoRow
          label="Address"
          value={student.address}
          icon="location-outline"
        />
        <ProfileInfoRow
          label="Medical information"
          value={student.medicalInformation}
          icon="medkit-outline"
        />
      </InformationSection>
    </BottomSheetModal>
  );
}
