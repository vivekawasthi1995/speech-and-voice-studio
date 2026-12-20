import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addDays, daysBetween, uid, ymd } from "./dates";
import { plannedWeekdays } from "./catalog";
import type { Checkpoint, CustomRoutine, Profile, SessionLog, VocabItem } from "./types";

export type SyncOp =
  | { t: "profile" }
  | { t: "session"; id: string }
  | { t: "routine"; id: string }
  | { t: "routine_del"; id: string }
  | { t: "vocab"; id: string }
  | { t: "vocab_del"; id: string }
  | { t: "checkpoint"; week: number };

export interface Entitlement {
  plan: "free" | "pro";
  proUntil: string | null;
}

interface State {
  profile: Profile | null;
  profileUpdatedAt: string | null;
  sessions: SessionLog[];
  customRoutines: CustomRoutine[];
  vocab: VocabItem[];
  checkpoints: Checkpoint[];
  entitlement: Entitlement;
  pendingOps: SyncOp[];
  prefs: {
    sound: boolean;
    vibrate: boolean;
    script: "devanagari" | "romanized";
    quietMode: boolean;
    reminderTime: string;
  };
  dismissedInstall: boolean;

  setProfile: (p: Omit<Profile, "createdAt" | "programStartDate" | "programWeek" | "weekStartDate" | "repeatedWeeks">) => void;
  updateCommitment: (minutesPerDay: number, daysPerWeek: number) => void;
  resetProgram: () => void;
  logSession: (s: Omit<SessionLog, "id">) => SessionLog;
  advanceWeekIfDue: () => { advanced: number; repeated: number };
  saveRoutine: (r: Omit<CustomRoutine, "id" | "createdAt" | "updatedAt"> & { id?: string }) => CustomRoutine;
  deleteRoutine: (id: string) => void;
  saveVocab: (v: Omit<VocabItem, "id" | "createdAt" | "practiceCount"> & { id?: string }) => void;
  bumpVocab: (ids: string[]) => void;
  deleteVocab: (id: string) => void;
  addCheckpoint: (c: Checkpoint) => void;
  setEntitlement: (e: Entitlement) => void;
  setPrefs: (p: Partial<State["prefs"]>) => void;
  dismissInstall: () => void;
  enqueue: (op: SyncOp) => void;
  drainOps: () => SyncOp[];
  replaceAll: (data: Partial<Pick<State, "profile" | "profileUpdatedAt" | "sessions" | "customRoutines" | "vocab" | "checkpoints">>) => void;
  clearLocal: () => void;
}

/** Program weeks are rolling 7-day spans starting on the day the user starts ("progress after 7 days"). */
function weekStartFor(date: string): string {
  return date;
}

const initial = {
  profile: null,
  profileUpdatedAt: null,
  sessions: [],
  customRoutines: [],
  vocab: [],
  checkpoints: [],
  entitlement: { plan: "free" as const, proUntil: null },
  pendingOps: [],
  prefs: { sound: true, vibrate: true, script: "devanagari" as const, quietMode: false, reminderTime: "07:30" },
  dismissedInstall: false,
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...initial,

      setProfile: (p) => {
        const today = ymd();
        const prev = get().profile;
        const profile: Profile = {
          ...p,
          createdAt: prev?.createdAt ?? new Date().toISOString(),
          programStartDate: prev?.programStartDate ?? today,
          programWeek: prev?.programWeek ?? 1,
          weekStartDate: prev?.weekStartDate ?? weekStartFor(today),
          repeatedWeeks: prev?.repeatedWeeks ?? 0,
        };
        set({ profile, profileUpdatedAt: new Date().toISOString() });
        get().enqueue({ t: "profile" });
      },

      updateCommitment: (minutesPerDay, daysPerWeek) => {
        const p = get().profile;
        if (!p) return;
        set({ profile: { ...p, minutesPerDay, daysPerWeek }, profileUpdatedAt: new Date().toISOString() });
        get().enqueue({ t: "profile" });
      },

      resetProgram: () => {
        const p = get().profile;
        if (!p) return;
        const today = ymd();
        set({
          profile: { ...p, programStartDate: today, programWeek: 1, weekStartDate: weekStartFor(today), repeatedWeeks: 0 },
          profileUpdatedAt: new Date().toISOString(),
        });
        get().enqueue({ t: "profile" });
      },

      logSession: (s) => {
        const log: SessionLog = { ...s, id: uid() };
        set({ sessions: [...get().sessions, log] });
        get().enqueue({ t: "session", id: log.id });
        return log;
      },

      /**
       * Weekly progression: every 7 days the program week advances if the user practised on
       * ≥ 60% of committed days (program sessions); otherwise the same week repeats.
       */
      advanceWeekIfDue: () => {
        const p = get().profile;
        if (!p) return { advanced: 0, repeated: 0 };
        let { programWeek, weekStartDate, repeatedWeeks } = p;
        const today = ymd();
        let advanced = 0;
        let repeated = 0;
        let guard = 0;
        while (daysBetween(weekStartDate, today) >= 7 && guard++ < 200) {
          const end = addDays(weekStartDate, 7);
          const days = new Set(
            get()
              .sessions.filter((s) => s.kind === "program" && s.completed)
              .map((s) => ymd(s.startedAt))
              .filter((d) => d >= weekStartDate && d < end),
          ).size;
          const need = Math.max(1, Math.ceil(0.6 * Math.min(p.daysPerWeek, plannedWeekdays(p.daysPerWeek).length)));
          if (days >= need) {
            programWeek += 1;
            advanced++;
          } else if (days > 0) {
            repeatedWeeks += 1;
            repeated++;
          }
          // Zero-practice weeks: keep same week silently (user was away).
          weekStartDate = end;
        }
        if (advanced || repeated || weekStartDate !== p.weekStartDate) {
          set({ profile: { ...p, programWeek, weekStartDate, repeatedWeeks }, profileUpdatedAt: new Date().toISOString() });
          get().enqueue({ t: "profile" });
        }
        return { advanced, repeated };
      },

      saveRoutine: (r) => {
        const now = new Date().toISOString();
        const existing = r.id ? get().customRoutines.find((x) => x.id === r.id) : undefined;
        const routine: CustomRoutine = existing
          ? { ...existing, name: r.name, items: r.items, updatedAt: now }
          : { id: uid(), name: r.name, items: r.items, createdAt: now, updatedAt: now };
        set({ customRoutines: [...get().customRoutines.filter((x) => x.id !== routine.id), routine] });
        get().enqueue({ t: "routine", id: routine.id });
        return routine;
      },

      deleteRoutine: (id) => {
        set({ customRoutines: get().customRoutines.filter((x) => x.id !== id) });
        get().enqueue({ t: "routine_del", id });
      },

      saveVocab: (v) => {
        const existing = v.id ? get().vocab.find((x) => x.id === v.id) : undefined;
        const item: VocabItem = existing
          ? { ...existing, ...v, id: existing.id }
          : { ...v, id: uid(), createdAt: new Date().toISOString(), practiceCount: 0 };
        set({ vocab: [...get().vocab.filter((x) => x.id !== item.id), item] });
        get().enqueue({ t: "vocab", id: item.id });
      },

      bumpVocab: (ids) => {
        if (!ids.length) return;
        set({ vocab: get().vocab.map((v) => (ids.includes(v.id) ? { ...v, practiceCount: v.practiceCount + 1 } : v)) });
        ids.forEach((id) => get().enqueue({ t: "vocab", id }));
      },

      deleteVocab: (id) => {
        set({ vocab: get().vocab.filter((x) => x.id !== id) });
        get().enqueue({ t: "vocab_del", id });
      },

      addCheckpoint: (c) => {
        set({ checkpoints: [...get().checkpoints.filter((x) => x.week !== c.week), c] });
        get().enqueue({ t: "checkpoint", week: c.week });
      },

      setEntitlement: (e) => set({ entitlement: e }),
      setPrefs: (p) => set({ prefs: { ...get().prefs, ...p } }),
      dismissInstall: () => set({ dismissedInstall: true }),
      enqueue: (op) => {
        set({ pendingOps: [...get().pendingOps, op].slice(-500) });
        if (typeof window !== "undefined") window.dispatchEvent(new Event("vss:sync"));
      },
      drainOps: () => {
        const ops = get().pendingOps;
        set({ pendingOps: [] });
        return ops;
      },
      replaceAll: (data) => set(data),
      clearLocal: () => set({ ...initial }),
    }),
    {
      name: "vss-store-v1",
      storage: createJSONStorage(() => {
        if (typeof window !== "undefined" && typeof window.localStorage?.setItem === "function") {
          return window.localStorage;
        }
        const mem = new Map<string, string>();
        return {
          getItem: (k: string) => mem.get(k) ?? null,
          setItem: (k: string, v: string) => {
            mem.set(k, v);
          },
          removeItem: (k: string) => {
            mem.delete(k);
          },
        };
      }),
      skipHydration: true,
    },
  ),
);

export function isPro(e: Entitlement): boolean {
  return e.plan === "pro" && !!e.proUntil && new Date(e.proUntil).getTime() > Date.now();
}
