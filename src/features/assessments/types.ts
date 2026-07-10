export interface AssessmentComponent {
  id: string;
  label: string;
  maxScore: number;
}

export interface ResultEntryFilters {
  session: string;
  term: string;
  class: string;
  classArm: string;
  subject: string;
}

export interface ResultEntryStudent {
  admissionNumber: string;
  fullName: string;
  class: string;
  classArm: string;
  status: "Active" | "Inactive";
  /** componentId -> entered score, undefined if not yet scored */
  scores: Record<string, number | undefined>;
}

export interface SubmitResultsPayload extends ResultEntryFilters {
  results: {
    admissionNumber: string;
    scores: Record<string, number>;
  }[];
}
