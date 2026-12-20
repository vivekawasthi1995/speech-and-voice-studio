import { isMockAuth } from "./mock";
import { pacerFor } from "./pacer";
import { ENV } from "./site";
import { buildOfflineQuickRoutine } from "./starter-drills";
import { isPro, useStore } from "./store";
import { supabase } from "./supabase";
import type { Exercise, Passage, Profile, Routine, RoutineBlock } from "./types";

interface RawServerBlock {
  key: string;
  exerciseId: string;
  durationSec: number;
  note?: string;
  exercise: Exercise;
  passage?: Passage | null;
}

interface RawServerRoutine {
  kind: "quick" | "program";
  refId: string;
  title: string;
  totalSec: number;
  nadiRatio?: [number, number, number];
  aakarTargetSec?: [number, number];
  blocks: RawServerBlock[];
  meta?: Record<string, unknown>;
}

function hydrateBlocks(raw: RawServerRoutine): Routine {
  const nadiRatio = (raw.meta?.nadiRatio as [number, number, number] | undefined) ?? raw.nadiRatio ?? [4, 0, 4];
  const aakarTargetSec = (raw.meta?.aakarTargetSec as [number, number] | undefined) ?? raw.aakarTargetSec ?? [12, 16];
  const blocks: RoutineBlock[] = raw.blocks.map((b) => ({
    key: b.key,
    exerciseId: b.exerciseId,
    title: b.exercise?.name ?? b.exerciseId,
    subtitle: b.exercise?.hindi_name,
    phase: b.exercise?.routine_phase,
    durationSec: b.durationSec,
    passageId: b.passage?.passage_id ?? null,
    pacer: pacerFor(b.exerciseId, { nadiRatio, aakarTargetSec }),
    note: b.note,
    exercise: b.exercise,
    passage: b.passage ?? null,
  }));
  return {
    kind: raw.kind,
    refId: raw.refId,
    title: raw.title,
    totalSec: raw.totalSec || blocks.reduce((a, b) => a + b.durationSec, 0),
    blocks,
    meta: {
      ...(raw.meta ?? {}),
      nadiRatio,
      aakarTargetSec,
    },
  };
}

async function callBackend<T>(endpoint: "routine" | "catalog" | "exercise" | "hydrate", body: Record<string, unknown>): Promise<T> {
  if (isMockAuth() || !ENV.supabaseUrl) {
    const pro = isPro(useStore.getState().entitlement);
    const res = await fetch(`/api/content/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(pro ? { "x-mock-pro": "true" } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error || `Backend error (${res.status})`);
    return data as T;
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(ENV.supabaseKey ? { apikey: ENV.supabaseKey } : {}),
  };
  const sb = supabase();
  if (sb) {
    const { data: { session } } = await sb.auth.getSession();
    if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  }
  const action = endpoint === "routine" ? String(body.action ?? "quick") : endpoint;
  const res = await fetch(`${ENV.supabaseUrl}/functions/v1/get-routine`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...body, action }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Backend error (${res.status})`);
  return data as T;
}

const weekCache = new Map<string, Routine[]>();

export function weekCacheKey(profile: Profile, startSessionIndex: number, quietMode: boolean, pro: boolean): string {
  return JSON.stringify({
    w: profile.programWeek,
    m: profile.minutesPerDay,
    d: profile.daysPerWeek,
    l: profile.language,
    f: profile.focusAreas,
    r: profile.ratings,
    s: profile.safetyFlags,
    q: quietMode,
    p: pro,
    i: startSessionIndex,
  });
}

export function getCachedWeekPlan(profile: Profile, startSessionIndex: number, quietMode: boolean, pro: boolean): Routine[] | null {
  return weekCache.get(weekCacheKey(profile, startSessionIndex, quietMode, pro)) ?? null;
}

export async function fetchWeekPlan(
  profile: Profile,
  startSessionIndex: number,
  quietMode: boolean,
  pro: boolean,
): Promise<Routine[]> {
  const key = weekCacheKey(profile, startSessionIndex, quietMode, pro);
  const hit = weekCache.get(key);
  if (hit) return hit;

  const res = await callBackend<{ routines: RawServerRoutine[] }>("routine", {
    action: "week",
    week: profile.programWeek,
    minutesPerDay: profile.minutesPerDay,
    daysPerWeek: profile.daysPerWeek,
    startSessionIndex,
    language: profile.language,
    focusAreas: profile.focusAreas,
    ratings: profile.ratings,
    safetyFlags: profile.safetyFlags,
    quietMode,
  });
  const hydrated = res.routines.map(hydrateBlocks);
  weekCache.set(key, hydrated);
  return hydrated;
}

export async function fetchQuickRoutine(
  minutes: 5 | 7,
  language: Profile["language"] = "both",
  safetyFlags: string[] = [],
  quietMode = false,
): Promise<Routine> {
  try {
    const res = await callBackend<RawServerRoutine>("routine", {
      action: "quick",
      minutes,
      language,
      safetyFlags,
      quietMode,
    });
    return hydrateBlocks(res);
  } catch {
    return buildOfflineQuickRoutine(minutes);
  }
}

export async function fetchProCatalog(): Promise<Exercise[]> {
  const res = await callBackend<{ exercises: Exercise[] }>("catalog", { action: "catalog" });
  return res.exercises ?? [];
}

export async function fetchProExercise(id: string): Promise<{
  exercise: Exercise;
  passages: Passage[];
  related: Pick<Exercise, "id" | "name" | "hindi_name" | "difficulty">[];
}> {
  return callBackend("exercise", { action: "exercise", id });
}

export async function hydrateExercisesById(ids: string[]): Promise<Record<string, Exercise>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  try {
    const res = await callBackend<{ exercises: Exercise[] }>("hydrate", { action: "hydrate", ids: unique });
    return Object.fromEntries((res.exercises ?? []).map((e) => [e.id, e]));
  } catch {
    return {};
  }
}
