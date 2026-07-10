import type { AssessmentComponent } from "./types";
import type { SelectOption } from "~/components/ui/select";

export const DEMO_ASSESSMENT_COMPONENTS: AssessmentComponent[] = [
  { id: "ca1", label: "CA1", maxScore: 20 },
  { id: "ca2", label: "CA2", maxScore: 20 },
  { id: "exam", label: "Exam", maxScore: 60 },
];

export const DEMO_SUBJECT_OPTIONS: SelectOption[] = [
  { label: "Physics", value: "Physics" },
  { label: "English Language", value: "English Language" },
  { label: "Agric Science", value: "Agric Science" },
  { label: "Chemistry", value: "Chemistry" },
  { label: "Civic Education", value: "Civic Education" },
];
