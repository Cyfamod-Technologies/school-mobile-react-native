import type { ReferenceOption } from "~/features/reference-data/types";
import type { StaffClass } from "~/features/staff/types";

/** Subject visibility is separate from permission to edit scores. */
export function resultEntrySubjects(
  subjects: ReferenceOption[],
  assignments: StaffClass[],
  classId: string,
  classArmId: string,
  isAdmin: boolean,
  assignedSubjectIds: string[],
): ReferenceOption[] {
  if (!classId) return [];
  const assigned = new Set(assignedSubjectIds);
  subjects = subjects.filter((subject) => assigned.has(subject.id));
  if (isAdmin) return subjects;

  const matching = assignments.filter(
    (assignment) =>
      assignment.classId === classId &&
      (!classArmId ||
        !assignment.classArmId ||
        assignment.classArmId === classArmId),
  );
  if (matching.some((assignment) => assignment.isClassTeacher)) return subjects;

  const taughtIds = new Set(
    matching.flatMap((assignment) => assignment.taughtSubjectIds),
  );
  return subjects.filter((subject) => taughtIds.has(subject.id));
}

export function resultEntryClasses(
  classes: ReferenceOption[],
  assignments: StaffClass[],
  sessionId: string,
  isAdmin: boolean,
): ReferenceOption[] {
  if (isAdmin) return classes;
  if (!sessionId) return [];
  const assigned = new Map<string, ReferenceOption>();
  assignments
    .filter((assignment) => assignment.sessionId === sessionId)
    .forEach((assignment) => {
      if (assignment.classId)
        assigned.set(assignment.classId, {
          id: assignment.classId,
          name: assignment.className,
        });
    });
  return Array.from(assigned.values());
}
