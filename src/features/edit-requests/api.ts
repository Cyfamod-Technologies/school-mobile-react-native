import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import type { EditRequest, SubmitEditRequestPayload } from "./types";

// Demo mode only — kept in-memory so a submitted request stays "pending"
// for the rest of the session. Once an endpoint exists, add the real axios
// call here (see src/features/auth/api.ts for the demo-branch pattern).
let demoRequests: EditRequest[] = [];

const EditRequestService = {
  submit: async (payload: SubmitEditRequestPayload): Promise<EditRequest> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const request: EditRequest = {
        id: `demo-${Date.now()}`,
        ...payload,
        status: "pending",
        submittedAt: new Date().toISOString(),
      };
      demoRequests = [
        ...demoRequests.filter(
          (r) => r.targetAdmissionNumber !== payload.targetAdmissionNumber,
        ),
        request,
      ];
      return request;
    }

    throw new Error(
      "EditRequestService.submit: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo behavior.",
    );
  },

  getPending: async (admissionNumber: string): Promise<EditRequest | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return (
        demoRequests.find(
          (r) =>
            r.targetAdmissionNumber === admissionNumber &&
            r.status === "pending",
        ) ?? null
      );
    }

    throw new Error(
      "EditRequestService.getPending: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo behavior.",
    );
  },
};

export default EditRequestService;
