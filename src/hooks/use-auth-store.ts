import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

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

interface AuthState {
  token: Token | null;
  /** Set on login for the student app; unused by the staff/parent apps. */
  role: UserRole | null;
  /** Which child a parent is currently viewing; null for the student role. */
  activeChildAdmissionNumber: string | null;
  setAuthToken: (token: Token) => void;
  clearAuthToken: () => void;
  isAuthenticated: () => boolean;
  setRole: (role: UserRole) => void;
  setActiveChild: (admissionNumber: string) => void;
  /** Restores role/active-child from disk; call once at app boot. */
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  role: null,
  activeChildAdmissionNumber: null,

  setAuthToken: (token: Token) => set({ token }),

  clearAuthToken: () => {
    set({ token: null, role: null, activeChildAdmissionNumber: null });
    AsyncStorage.multiRemove([ROLE_KEY, ACTIVE_CHILD_KEY]);
  },

  isAuthenticated: () => get().token !== null,

  setRole: (role) => {
    set({ role });
    AsyncStorage.setItem(ROLE_KEY, role);
  },

  setActiveChild: (admissionNumber) => {
    set({ activeChildAdmissionNumber: admissionNumber });
    AsyncStorage.setItem(ACTIVE_CHILD_KEY, admissionNumber);
  },

  hydrate: async () => {
    const [role, activeChild] = await Promise.all([
      AsyncStorage.getItem(ROLE_KEY),
      AsyncStorage.getItem(ACTIVE_CHILD_KEY),
    ]);
    set({
      role: role === "student" || role === "parent" ? role : null,
      activeChildAdmissionNumber: activeChild,
    });
  },
}));
