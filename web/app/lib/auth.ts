import { create } from "zustand";
import type { User } from "@supabase/supabase-js";

interface AuthState {
  ready: boolean; // auth state resolved
  hydrated: boolean; // local store rehydrated
  user: User | null;
  syncing: boolean;
  set: (p: Partial<Omit<AuthState, "set">>) => void;
}

export const useAuth = create<AuthState>()((set) => ({
  ready: false,
  hydrated: false,
  user: null,
  syncing: false,
  set: (p) => set(p),
}));
