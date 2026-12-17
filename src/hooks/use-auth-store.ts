import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { restoreSession } from "~/lib/restore-session";
import { getToken } from "~/lib/secure-storage";

/**
 * Shape of the session returned by your auth endpoint.
 * Adjust these fields to match your backend's login response.
 */
export interface Token {
  access: string;
}

/** Which kind of account is signed in on this device (student app only). */
export type UserRole = "student" | "parent";

const ROLE_KEY = "app_auth_role";
const ACTIVE_CHILD_KEY = "app_active_child";
const STAFF_ROLE_KEY = "app_auth_staff_role";

interface AuthState {
  hydrationStatus: "loading" | "ready" | "error";
  token: Token | null;
  /** Set on login for the household app; unused by the staff app. */
  role: UserRole | null;
  /** System role string (e.g. "admin", "teacher") from the staff-app login
   * response; unused by the household app. */
  staffRole: string | null;
  /** Which child a parent is currently viewing; null for the student role. */
  activeChildAdmissionNumber: string | null;
  setAuthToken: (token: Token) => void;
  clearAuthToken: () => void;
  isAuthenticated: () => boolean;
  setRole: (role: UserRole) => void;
  setStaffRole: (role: string) => void;
  setActiveChild: (admissionNumber: string) => void;
  /** Restores the session token, role and active-child from disk; call once
   * at app boot. */
  hydrate: () => Promise<void>;
}

let authRevision = 0;
let hydrationPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrationStatus: "loading",
  token: null,
  role: null,
  staffRole: null,
  activeChildAdmissionNumber: null,

  setAuthToken: (token: Token) => {
    authRevision += 1;
    set({ token, hydrationStatus: "ready" });
  },

  clearAuthToken: () => {
    authRevision += 1;
    set({
      hydrationStatus: "ready",
      token: null,
      role: null,
      staffRole: null,
      activeChildAdmissionNumber: null,
    });
    AsyncStorage.multiRemove([ROLE_KEY, STAFF_ROLE_KEY, ACTIVE_CHILD_KEY]);
  },

  isAuthenticated: () => get().token !== null,

  setRole: (role) => {
    set({ role });
    AsyncStorage.setItem(ROLE_KEY, role);
  },

  setStaffRole: (role) => {
    set({ staffRole: role });
    AsyncStorage.setItem(STAFF_ROLE_KEY, role);
  },

  setActiveChild: (admissionNumber) => {
    set({ activeChildAdmissionNumber: admissionNumber });
    AsyncStorage.setItem(ACTIVE_CHILD_KEY, admissionNumber);
  },

  hydrate: () => {
    if (hydrationPromise) return hydrationPromise;
    const revision = authRevision;
    set({ hydrationStatus: "loading" });
    hydrationPromise = (async () => {
      try {
        const session = await restoreSession(getToken, () =>
          Promise.all([
            AsyncStorage.getItem(ROLE_KEY),
            AsyncStorage.getItem(STAFF_ROLE_KEY),
            AsyncStorage.getItem(ACTIVE_CHILD_KEY),
          ]),
        );
        // A login/logout that happened during storage reads owns the session.
        if (revision !== authRevision) return;
        set({
          token: session.token ? { access: session.token } : null,
          role: session.role,
          staffRole: session.staffRole,
          activeChildAdmissionNumber: session.activeChildAdmissionNumber,
          hydrationStatus: "ready",
        });
      } catch {
        if (revision !== authRevision) return;
        // Preserve storage for a retry; never erase a session on a read error.
        set({ hydrationStatus: "error" });
      } finally {
        hydrationPromise = null;
      }
    })();
    return hydrationPromise;
  },
}));
