import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { DEMO_RESULT_PINS } from "./demo-data";
import type { GenerateResultPinPayload, ResultPin } from "./types";

interface BackendResultPin {
  id: string;
  pin_code: string;
  status?: string | null;
  max_usage?: number | null;
  use_count?: number | null;
  expires_at?: string | null;
  updated_at?: string | null;
  session?: { id: string; name?: string | null } | null;
  term?: { id: string; name?: string | null } | null;
}

function mapResultPin(pin: BackendResultPin): ResultPin {
  return {
    id: pin.id,
    pin: pin.pin_code ?? "",
    status: pin.status ?? "active",
    // A null cap is the server saying "unlimited", so it stays undefined
    // rather than collapsing to a number the student would read as a limit.
    maxUsage: pin.max_usage ?? undefined,
    usageCount: pin.use_count ?? 0,
    expiresAt: pin.expires_at ?? undefined,
    updatedAt: pin.updated_at ?? undefined,
    session: { id: pin.session?.id ?? "", name: pin.session?.name ?? "" },
    term: { id: pin.term?.id ?? "", name: pin.term?.name ?? "" },
  };
}

const ResultPinService = {
  getResultPins: async (studentId: string): Promise<ResultPin[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return DEMO_RESULT_PINS;
    }

    const { data } = await axiosPrivate.get<{ data: BackendResultPin[] }>(
      `/students/${studentId}/result-pins`,
    );
    return data.data.map(mapResultPin);
  },

  /**
   * The signed-in student's own PINs. Scoped by the bearer token rather than a
   * path id, so there is no per-child variant a parent could call — see
   * `useGetMyResultPins`. Read-only: issuing and invalidating stay staff-side.
   */
  getMyResultPins: async (): Promise<ResultPin[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return DEMO_RESULT_PINS;
    }

    const { data } = await axiosPrivate.get<{ data: BackendResultPin[] }>(
      "/student/result-pins",
    );
    return data.data.map(mapResultPin);
  },

  generateResultPin: async (
    studentId: string,
    payload: GenerateResultPinPayload,
  ): Promise<ResultPin> => {
    if (isDemoModeEnabled) {
      await demoDelay(350);
      return {
        id: `demo-result-pin-${Date.now()}`,
        pin: "J8452901PM",
        status: "active",
        maxUsage: payload.maxUsage ?? 1,
        usageCount: 0,
        expiresAt: payload.expiresAt,
        updatedAt: new Date().toISOString(),
        session: { id: payload.sessionId, name: payload.sessionId },
        term: { id: payload.termId, name: payload.termId },
      };
    }

    const { data } = await axiosPrivate.post<{ data: BackendResultPin }>(
      `/students/${studentId}/result-pins`,
      {
        session_id: payload.sessionId,
        term_id: payload.termId,
        expires_at: payload.expiresAt,
        max_usage: payload.maxUsage,
        regenerate: payload.regenerate ?? false,
      },
    );
    return mapResultPin(data.data);
  },

  invalidateResultPin: async (resultPinId: string): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return;
    }

    await axiosPrivate.put(`/result-pins/${resultPinId}/invalidate`);
  },
};

export default ResultPinService;
