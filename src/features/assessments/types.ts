export interface AssessmentComponentFilters {
  subjectId: string;
  sessionId: string;
  termId: string;
}

export interface AssessmentComponent {
  id: string;
  label: string;
  maxScore: number;
}

export interface ResultEntryFilters {
  sessionId: string;
  termId: string;
  classId: string;
  classArmId: string;
  subjectId: string;
}

export interface ResultEntryStudent {
  id: string;
  admissionNumber: string;
  fullName: string;
  class: string;
  classArm: string;
  classArmId?: string;
  status: "Active" | "Inactive";
  /** componentId -> entered score, undefined if not yet scored */
  scores: Record<string, number | undefined>;
}

export interface SubmitResultsPayload extends ResultEntryFilters {
  results: {
    studentId: string;
    scores: Record<string, number | null>;
  }[];
}
