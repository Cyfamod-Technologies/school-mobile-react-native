import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { format, isValid, parseISO } from "date-fns";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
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
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({
    gender: student.gender ?? "",
    dateOfBirth: student.dateOfBirth ?? "",
    nationality: student.nationality ?? "",
    stateOfOrigin: student.stateOfOrigin ?? "",
    lgaOfOrigin: student.lgaOfOrigin ?? "",
    bloodGroup: student.bloodGroup ?? "",
    admissionDate: student.admissionDate ?? "",
    session: student.session,
    term: student.term ?? "",
    section: student.section ?? "",
    house: student.house ?? "",
    club: student.club ?? "",
    parentName: student.parentName ?? student.guardianName ?? "",
    parentPhone: student.parentPhone ?? student.guardianPhone ?? "",
    email: student.email,
    phone: student.phone,
    address: student.address,
    medicalInformation: student.medicalInformation ?? "",
  });
  const className = [student.class, student.classArm]
    .filter(Boolean)
    .join(" - ");

  useEffect(() => {
    if (!visible) setIsEditing(false);
  }, [visible]);

  const updateDraft = (key: keyof typeof draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <BottomSheetModal
      visible={visible}
      title="Student information"
      description={`Profile and school information for ${student.fullName}`}
      onClose={onClose}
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
      <InformationSection
        title="Biodata"
        description="Personal information and background."
      >
        {isEditing ? (
          <View className="gap-3">
            <Input
              label="Gender"
              value={draft.gender}
              onChangeText={(value) => updateDraft("gender", value)}
            />
            <Input
              label="Date of birth"
              value={draft.dateOfBirth}
              onChangeText={(value) => updateDraft("dateOfBirth", value)}
              placeholder="YYYY-MM-DD"
            />
            <Input
              label="Nationality"
              value={draft.nationality}
              onChangeText={(value) => updateDraft("nationality", value)}
            />
            <Input
              label="State of origin"
              value={draft.stateOfOrigin}
              onChangeText={(value) => updateDraft("stateOfOrigin", value)}
            />
            <Input
              label="LGA of origin"
              value={draft.lgaOfOrigin}
              onChangeText={(value) => updateDraft("lgaOfOrigin", value)}
            />
            <Input
              label="Blood group"
              value={draft.bloodGroup}
              onChangeText={(value) => updateDraft("bloodGroup", value)}
            />
          </View>
        ) : (
          <>
            <ProfileInfoRow
              label="Gender"
              value={draft.gender}
              icon="male-female-outline"
            />
            <ProfileInfoRow
              label="Date of birth"
              value={formatDisplayDate(draft.dateOfBirth)}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Nationality"
              value={draft.nationality}
              icon="flag-outline"
            />
            <ProfileInfoRow
              label="State of origin"
              value={draft.stateOfOrigin}
              icon="map-outline"
            />
            <ProfileInfoRow
              label="LGA of origin"
              value={draft.lgaOfOrigin}
              icon="navigate-outline"
            />
            <ProfileInfoRow
              label="Blood group"
              value={draft.bloodGroup}
              icon="water-outline"
            />
          </>
        )}
      </InformationSection>

      <View className="my-2 h-px bg-border" />

      <InformationSection
        title="Academic information"
        description="Current placement and admission details."
      >
        {isEditing ? (
          <View className="gap-3">
            <Input
              label="Admission date"
              value={draft.admissionDate}
              onChangeText={(value) => updateDraft("admissionDate", value)}
              placeholder="YYYY-MM-DD"
            />
            <Input label="Class" value={className} editable={false} />
            <Input
              label="Current session"
              value={draft.session}
              onChangeText={(value) => updateDraft("session", value)}
            />
            <Input
              label="Current term"
              value={draft.term}
              onChangeText={(value) => updateDraft("term", value)}
            />
            <Input
              label="Section"
              value={draft.section}
              onChangeText={(value) => updateDraft("section", value)}
            />
            <Input
              label="House"
              value={draft.house}
              onChangeText={(value) => updateDraft("house", value)}
            />
            <Input
              label="Club"
              value={draft.club}
              onChangeText={(value) => updateDraft("club", value)}
            />
          </View>
        ) : (
          <>
            <ProfileInfoRow
              label="Admission date"
              value={formatDisplayDate(draft.admissionDate)}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Class"
              value={className}
              icon="school-outline"
            />
            <ProfileInfoRow
              label="Current session"
              value={draft.session}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Current term"
              value={draft.term}
              icon="book-outline"
            />
            <ProfileInfoRow
              label="Section"
              value={draft.section}
              icon="grid-outline"
            />
            <ProfileInfoRow
              label="House"
              value={draft.house}
              icon="home-outline"
            />
            <ProfileInfoRow
              label="Club"
              value={draft.club}
              icon="ribbon-outline"
            />
          </>
        )}
      </InformationSection>

      <View className="my-2 h-px bg-border" />

      <InformationSection
        title="Contact & care"
        description="Family contact, address, and medical information."
      >
        {isEditing ? (
          <View className="gap-3">
            <Input
              label="Parent / guardian"
              value={draft.parentName}
              onChangeText={(value) => updateDraft("parentName", value)}
            />
            <Input
              label="Parent phone"
              value={draft.parentPhone}
              onChangeText={(value) => updateDraft("parentPhone", value)}
            />
            <Input
              label="Student email"
              value={draft.email}
              onChangeText={(value) => updateDraft("email", value)}
            />
            <Input
              label="Student phone"
              value={draft.phone}
              onChangeText={(value) => updateDraft("phone", value)}
            />
            <Input
              label="Address"
              value={draft.address}
              onChangeText={(value) => updateDraft("address", value)}
              multiline
            />
            <Input
              label="Medical information"
              value={draft.medicalInformation}
              onChangeText={(value) => updateDraft("medicalInformation", value)}
              multiline
            />
          </View>
        ) : (
          <>
            <ProfileInfoRow
              label="Parent / guardian"
              value={draft.parentName}
              icon="people-outline"
              emptyLabel="Not linked"
            />
            <ProfileInfoRow
              label="Parent phone"
              value={draft.parentPhone}
              icon="call-outline"
            />
            <ProfileInfoRow
              label="Student email"
              value={draft.email}
              icon="mail-outline"
            />
            <ProfileInfoRow
              label="Student phone"
              value={draft.phone}
              icon="call-outline"
            />
            <ProfileInfoRow
              label="Address"
              value={draft.address}
              icon="location-outline"
            />
            <ProfileInfoRow
              label="Medical information"
              value={draft.medicalInformation}
              icon="medkit-outline"
            />
          </>
        )}
      </InformationSection>

    </BottomSheetModal>
  );
}
