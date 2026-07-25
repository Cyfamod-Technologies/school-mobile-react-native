import { create } from "zustand";

/**
 * Tracks whether the "you don't have access" modal should be visible.
 *
 * Set by the axiosPrivate response interceptor (src/lib/config/axios.ts) when
 * an authenticated request comes back 401 for a reason other than an expired
 * token (e.g. the signed-in role isn't permitted to hit that endpoint) —
 * cases which currently surface as a bare "Unauthenticated." message rather
 * than triggering the existing silent-logout path.
 */
interface UnauthorizedState {
  visible: boolean;
  message: string | null;
  show: (message?: string) => void;
  hide: () => void;
}

export const useUnauthorizedStore = create<UnauthorizedState>((set) => ({
  visible: false,
  message: null,
  show: (message) => set({ visible: true, message: message ?? null }),
  hide: () => set({ visible: false, message: null }),
}));
