import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  role: null,
  staffRole: null,
  activeChildAdmissionNumber: null,

  setAuthToken: (token: Token) => set({ token }),

  clearAuthToken: () => {
    set({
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

  hydrate: async () => {
    // The token comes from SecureStore rather than AsyncStorage — it is the
    // same value the axiosPrivate interceptor puts on every request. Leaving
    // it out of the store meant a session restored from disk looked signed
    // out to anything reading `token`, which is how `useLogout` came to skip
    // `POST /logout` entirely on any launch where the user had not signed in
    // by hand, leaving the token alive server-side.
    const [token, role, staffRole, activeChild] = await Promise.all([
      getToken(),
      AsyncStorage.getItem(ROLE_KEY),
      AsyncStorage.getItem(STAFF_ROLE_KEY),
      AsyncStorage.getItem(ACTIVE_CHILD_KEY),
    ]);
    set({
      token: token ? { access: token } : null,
      role: role === "student" || role === "parent" ? role : null,
      staffRole,
      activeChildAdmissionNumber: activeChild,
    });
  },
}));
