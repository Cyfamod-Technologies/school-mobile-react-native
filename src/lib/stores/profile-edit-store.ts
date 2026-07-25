import { create } from "zustand";

interface ProfileEditState {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (value: boolean) => void;
  /** Bumped whenever a pending edit should be discarded (e.g. the user
   * confirmed leaving the profile screen with unsaved changes). Screens with
   * in-progress edits should watch this and reset their own local state. */
  discardSignal: number;
  requestDiscard: () => void;
}

export const useProfileEditStore = create<ProfileEditState>((set) => ({
  hasUnsavedChanges: false,
  setHasUnsavedChanges: (value) => set({ hasUnsavedChanges: value }),
  discardSignal: 0,
  requestDiscard: () =>
    set((state) => ({
      hasUnsavedChanges: false,
      discardSignal: state.discardSignal + 1,
    })),
}));
