export type SearchParams = {
  [key: string]: string | number | boolean | undefined;
};

/**
 * Factory for the common query-key shapes of a REST resource.
 * Add feature-specific keys alongside these as your app grows.
 *
 * Example:
 *   const KEYS = createQueryKeys("posts");
 *   KEYS.all              // ["posts"]
 *   KEYS.table({ page })  // ["posts", { page }]
 *   KEYS.byId("123")      // ["posts", "123"]
 */
const createQueryKeys = <T extends string>(entity: T) => ({
  all: [entity] as const,
  table: (searchParams?: SearchParams) => [entity, searchParams] as const,
  byId: (id: string) => [entity, id] as const,
});

export const QUERY_KEYS = {
  users: {
    me: ["me"] as const,
    ...createQueryKeys("users"),
  },
  appVersion: {
    config: ["appVersion", "config"] as const,
  },
  staffDashboard: {
    root: ["staffDashboard"] as const,
  },
  studentDashboard: {
    root: ["studentDashboard"] as const,
    byChild: (admissionNumber?: string) =>
      ["studentDashboard", admissionNumber ?? "self"] as const,
  },
  parentDashboard: {
    root: ["parentDashboard"] as const,
  },
  editRequests: {
    byChild: (admissionNumber?: string) =>
      ["editRequests", admissionNumber ?? "self"] as const,
  },
  staffStudents: {
    ...createQueryKeys("staffStudents"),
  },
  resultEntry: {
    components: ["resultEntry", "components"] as const,
    roster: (searchParams?: SearchParams) =>
      ["resultEntry", "roster", searchParams] as const,
  },
};
