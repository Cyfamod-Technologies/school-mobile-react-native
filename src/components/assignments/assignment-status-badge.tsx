import { Badge } from "~/components/ui/badge";
import type { AssignmentStatus } from "~/features/assignments/types";

export function AssignmentStatusBadge({
  status,
}: {
  status: AssignmentStatus;
}) {
  return (
    <Badge
      label={status === "active" ? "Active" : "Past due"}
      variant={status === "active" ? "warning" : "outline"}
      dot
    />
  );
}
