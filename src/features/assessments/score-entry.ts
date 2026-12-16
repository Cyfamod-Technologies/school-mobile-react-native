import type { AssessmentComponent } from "./types";

/** Blank removes a recorded component; zero is a recorded mark. */
export function parseScoreEntry(
  entered: Record<string, string>,
  components: AssessmentComponent[],
): Record<string, number | null> | null {
  const scores: Record<string, number | null> = {};
  for (const component of components) {
    const value = (entered[component.id] ?? "").trim();
    if (!value) {
      scores[component.id] = null;
      continue;
    }
    const score = Number(value);
    if (!Number.isFinite(score) || score < 0 || score > component.maxScore) {
      return null;
    }
    scores[component.id] = score;
  }
  return scores;
}
