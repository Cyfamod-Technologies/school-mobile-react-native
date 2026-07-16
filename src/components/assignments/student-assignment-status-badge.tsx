import { Badge } from "~/components/ui/badge";
import type { StudentAssignmentStatus } from "~/features/assignments/types";

const statusConfig = {
  pending: { label: "Pending", variant: "warning" },
  submitted: { label: "Submitted", variant: "success" },
  overdue: { label: "Overdue", variant: "destructive" },
} as const;

export function StudentAssignmentStatusBadge({
  status,
}: {
  status: StudentAssignmentStatus;
}) {
  const config = statusConfig[status];
  return <Badge label={config.label} variant={config.variant} dot />;
}
