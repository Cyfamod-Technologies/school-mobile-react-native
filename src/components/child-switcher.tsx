import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Select } from "~/components/ui/select";
import { useParentChildren } from "~/features/student/hooks";

/**
 * Lets a signed-in parent pick which child's data the app currently shows.
 * Renders nothing for the student role or for a parent with a single child.
 */
export function ChildSwitcherHeader() {
  const insets = useSafeAreaInsets();
  const { children, activeChildAdmissionNumber, setActiveChild } =
    useParentChildren();

  if (children.length <= 1) return null;

  return (
    <View
      className="border-b border-border bg-card px-5 pb-3"
      style={{ paddingTop: insets.top + 8 }}
    >
      <Select
        value={activeChildAdmissionNumber ?? ""}
        onValueChange={setActiveChild}
        options={children.map((child) => ({
          label: `${child.fullName} · ${child.class} ${child.classArm}`,
          value: child.admissionNumber,
        }))}
        placeholder="Select child"
      />
    </View>
  );
}
