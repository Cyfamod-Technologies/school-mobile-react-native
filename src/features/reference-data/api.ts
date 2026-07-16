import { axiosPrivate } from "~/lib/config/axios";
import { demoDelay, isDemoModeEnabled } from "~/lib/config/demo";
import type { GradingScale, ReferenceOption } from "./types";

interface BackendNamedResource {
  id: string;
  name?: string | null;
  label?: string | null;
}

interface LaravelPage<T> {
  data: T[];
}

const list = <T>(payload: T[] | LaravelPage<T>): T[] =>
  Array.isArray(payload) ? payload : payload.data;

const normalize = (item: BackendNamedResource): ReferenceOption => ({
  id: item.id,
  name: item.label ?? item.name ?? "Unnamed",
});

const demo = {
  sessions: [
    { id: "demo-session-2024", name: "2024/2025" },
    { id: "demo-session-2025", name: "2025/2026" },
  ],
  terms: [
    { id: "demo-term-1", name: "1st" },
    { id: "demo-term-2", name: "2nd" },
    { id: "demo-term-3", name: "3rd" },
  ],
  classes: [
    { id: "demo-class-p3", name: "Primary 3" },
    { id: "demo-class-ss1", name: "SS 1" },
    { id: "demo-class-ss2", name: "SS 2" },
    { id: "demo-class-ss3", name: "SS 3" },
  ],
  arms: [
    { id: "demo-arm-main", name: "Main" },
    { id: "demo-arm-a", name: "A" },
    { id: "demo-arm-b", name: "B" },
  ],
  subjects: [
    { id: "demo-subject-physics", name: "Physics" },
    { id: "demo-subject-english", name: "English Language" },
    { id: "demo-subject-agric", name: "Agric Science" },
    { id: "demo-subject-chemistry", name: "Chemistry" },
    { id: "demo-subject-civic", name: "Civic Education" },
  ],
};

const ReferenceDataService = {
  getSessions: async (): Promise<ReferenceOption[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return demo.sessions;
    }
    const { data } =
      await axiosPrivate.get<BackendNamedResource[]>("/api/v1/sessions");
    return data.map(normalize);
  },

  getTerms: async (sessionId: string): Promise<ReferenceOption[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return demo.terms;
    }
    const { data } = await axiosPrivate.get<BackendNamedResource[]>(
      `/api/v1/sessions/${sessionId}/terms`,
    );
    return data.map(normalize);
  },

  getClasses: async (): Promise<ReferenceOption[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return demo.classes;
    }
    const { data } =
      await axiosPrivate.get<BackendNamedResource[]>("/api/v1/classes");
    return data.map(normalize);
  },

  getArms: async (classId: string): Promise<ReferenceOption[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return demo.arms;
    }
    const { data } = await axiosPrivate.get<BackendNamedResource[]>(
      `/api/v1/classes/${classId}/arms`,
    );
    return data.map(normalize);
  },

  getSubjects: async (): Promise<ReferenceOption[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return demo.subjects;
    }
    const { data } = await axiosPrivate.get<
      BackendNamedResource[] | LaravelPage<BackendNamedResource>
    >("/api/v1/settings/subjects", { params: { per_page: 100 } });
    return list(data).map(normalize);
  },

  getGradingScales: async (): Promise<GradingScale[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{
      data: {
        id: string;
        name: string;
        grade_ranges?: {
          id: string;
          grade_label?: string;
          label?: string;
          min_score: number;
          max_score: number;
          description?: string;
        }[];
      }[];
    }>("/api/v1/grades/scales");
    return data.data.map((scale) => ({
      id: scale.id,
      name: scale.name,
      gradeRanges: (scale.grade_ranges ?? []).map((range) => ({
        id: range.id,
        label: range.grade_label ?? range.label ?? "",
        minScore: Number(range.min_score),
        maxScore: Number(range.max_score),
        description: range.description,
      })),
    }));
  },
};

export default ReferenceDataService;
