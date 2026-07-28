import { useState } from "react";
import { View } from "react-native";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";

interface EditableSheetProps {
  visible: boolean;
  title: string;
  description: string;
  children: React.ReactNode;
  editChildren: React.ReactNode;
  onClose: () => void;
}

export default function EditableSheet({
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
