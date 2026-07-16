export interface ReferenceOption {
  id: string;
  name: string;
}

export interface GradingScale {
  id: string;
  name: string;
  gradeRanges: {
    id: string;
    label: string;
    minScore: number;
    maxScore: number;
    description?: string;
  }[];
}
