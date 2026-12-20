import type { SupabaseClient } from "@supabase/supabase-js";
import { getMockSub, isMockAuth, isMockPayments } from "./mock";
import { reportError } from "./monitoring";
import { useStore, type SyncOp } from "./store";
import { supabase } from "./supabase";
import type { Checkpoint, CustomRoutine, Profile, SessionLog, VocabItem } from "./types";

let userId: string | null = null;
let flushing = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const sessionRow = (s: SessionLog, uid: string) => ({
  id: s.id,
  user_id: uid,
  started_at: s.startedAt,
  ended_at: s.endedAt,
  duration_sec: Math.round(s.durationSec),
  kind: s.kind,
  ref_id: s.refId,
  title: s.title,
  program_week: s.programWeek,
  exercise_ids: s.exerciseIds,
  completed: s.completed,
  fatigue: s.fatigue ?? null,
});

const routineRow = (r: CustomRoutine, uid: string) => ({
  id: r.id,
  user_id: uid,
  name: r.name,
  items: r.items,
  created_at: r.createdAt,
  updated_at: r.updatedAt,
});

const vocabRow = (v: VocabItem, uid: string) => ({
  id: v.id,
  user_id: uid,
  kind: v.kind,
  language: v.language,
  text: v.text,
  notes: v.notes ?? null,
  practice_count: v.practiceCount,
  created_at: v.createdAt,
});

async function applyOp(sb: SupabaseClient, uid: string, op: SyncOp) {
  const st = useStore.getState();
  switch (op.t) {
    case "profile": {
      if (!st.profile) return;
      const { error } = await sb
        .from("profiles")
        .update({ data: st.profile, data_updated_at: st.profileUpdatedAt, updated_at: new Date().toISOString() })
        .eq("id", uid);
      if (error) throw error;
      return;
    }
    case "session": {
      const s = st.sessions.find((x) => x.id === op.id);
      if (!s) return;
      const { error } = await sb.from("session_logs").upsert(sessionRow(s, uid));
      if (error) throw error;
      return;
    }
    case "routine": {
      const r = st.customRoutines.find((x) => x.id === op.id);
      if (!r) return;
      const { error } = await sb.from("custom_routines").upsert(routineRow(r, uid));
      if (error) throw error;
      return;
    }
    case "routine_del": {
      const { error } = await sb.from("custom_routines").delete().eq("id", op.id);
      if (error) throw error;
      return;
    }
    case "vocab": {
      const v = st.vocab.find((x) => x.id === op.id);
      if (!v) return;
      const { error } = await sb.from("vocab_items").upsert(vocabRow(v, uid));
      if (error) throw error;
      return;
    }
    case "vocab_del": {
      const { error } = await sb.from("vocab_items").delete().eq("id", op.id);
      if (error) throw error;
      return;
    }
    case "checkpoint": {
      const c = st.checkpoints.find((x) => x.week === op.week);
      if (!c) return;
      const { error } = await sb.from("checkpoints").upsert({ user_id: uid, week: c.week, date: c.date, ratings: c.ratings });
      if (error) throw error;
      return;
    }
  }
}

function dedupe(ops: SyncOp[]): SyncOp[] {
  const seen = new Set<string>();
  const out: SyncOp[] = [];
  for (let i = ops.length - 1; i >= 0; i--) {
    const k = JSON.stringify(ops[i]);
    if (seen.has(k)) continue;
    seen.add(k);
    out.unshift(ops[i]);
  }
  return out;
}

export async function flush() {
  if (isMockAuth()) {
    useStore.getState().drainOps();
    return;
  }
  const sb = supabase();
  if (!sb || !userId || flushing || (typeof navigator !== "undefined" && !navigator.onLine)) return;
  flushing = true;
  const ops = dedupe(useStore.getState().drainOps());
  const failed: SyncOp[] = [];
  for (const op of ops) {
    try {
      await applyOp(sb, userId, op);
    } catch (e) {
      failed.push(op);
      reportError(e, { where: "sync.flush", op: op.t });
    }
  }
  if (failed.length) failed.forEach((op) => useStore.getState().enqueue(op));
  flushing = false;
}

export function scheduleFlush(delay = 1500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, delay);
}

/** Pull everything for the user and merge with local (guest) data, then push local-only items. */
export async function pullAndMerge(uid: string) {
  if (isMockAuth()) {
    userId = uid;
    const sub = getMockSub();
    useStore.getState().setEntitlement({ plan: sub.plan, proUntil: sub.proUntil });
    useStore.getState().drainOps();
    return;
  }
  const sb = supabase();
  if (!sb) return;
  userId = uid;
  const [prof, sess, rout, voc, chk] = await Promise.all([
    sb.from("profiles").select("*").eq("id", uid).maybeSingle(),
    sb.from("session_logs").select("*").order("started_at", { ascending: true }).limit(5000),
    sb.from("custom_routines").select("*"),
    sb.from("vocab_items").select("*"),
    sb.from("checkpoints").select("*"),
  ]);
  const err = prof.error || sess.error || rout.error || voc.error || chk.error;
  if (err) {
    reportError(err, { where: "sync.pull" });
    return;
  }
  const st = useStore.getState();

  // Profile: newest wins.
  let profile = st.profile;
  let profileUpdatedAt = st.profileUpdatedAt;
  const remoteProfile = prof.data?.data as Profile | null;
  const remoteAt = prof.data?.data_updated_at as string | null;
  if (remoteProfile && (!profileUpdatedAt || (remoteAt && remoteAt > profileUpdatedAt))) {
    profile = remoteProfile;
    profileUpdatedAt = remoteAt;
  } else if (st.profile) st.enqueue({ t: "profile" });

  // Sessions: union by id.
  const remoteSessions: SessionLog[] = (sess.data ?? []).map((r) => ({
    id: r.id,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    durationSec: r.duration_sec,
    kind: r.kind,
    refId: r.ref_id,
    title: r.title ?? "",
    programWeek: r.program_week,
    exerciseIds: r.exercise_ids ?? [],
    completed: r.completed,
    fatigue: r.fatigue ?? undefined,
  }));
  const remoteSessIds = new Set(remoteSessions.map((s) => s.id));
  const localOnlySessions = st.sessions.filter((s) => !remoteSessIds.has(s.id));
  localOnlySessions.forEach((s) => st.enqueue({ t: "session", id: s.id }));
  const sessions = [...remoteSessions, ...localOnlySessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  // Routines: newest updatedAt wins per id.
  const routines = new Map<string, CustomRoutine>();
  for (const r of rout.data ?? [])
    routines.set(r.id, { id: r.id, name: r.name, items: r.items, createdAt: r.created_at, updatedAt: r.updated_at });
  for (const r of st.customRoutines) {
    const remote = routines.get(r.id);
    if (!remote || r.updatedAt > remote.updatedAt) {
      routines.set(r.id, r);
      st.enqueue({ t: "routine", id: r.id });
    }
  }

  // Vocab: union by id.
  const vocab = new Map<string, VocabItem>();
  for (const v of voc.data ?? [])
    vocab.set(v.id, {
      id: v.id,
      kind: v.kind,
      language: v.language,
      text: v.text,
      notes: v.notes ?? undefined,
      practiceCount: v.practice_count,
      createdAt: v.created_at,
    });
  for (const v of st.vocab) {
    const remote = vocab.get(v.id);
    if (!remote || v.practiceCount > remote.practiceCount) {
      vocab.set(v.id, v);
      st.enqueue({ t: "vocab", id: v.id });
    }
  }

  const checkpoints = new Map<number, Checkpoint>();
  for (const c of chk.data ?? []) checkpoints.set(c.week, { week: c.week, date: c.date, ratings: c.ratings });
  for (const c of st.checkpoints)
    if (!checkpoints.has(c.week)) {
      checkpoints.set(c.week, c);
      st.enqueue({ t: "checkpoint", week: c.week });
    }

  st.replaceAll({
    profile,
    profileUpdatedAt,
    sessions,
    customRoutines: [...routines.values()],
    vocab: [...vocab.values()],
    checkpoints: [...checkpoints.values()],
  });
  st.setEntitlement({
    plan: (prof.data?.plan as "free" | "pro") ?? "free",
    proUntil: (prof.data?.pro_until as string | null) ?? null,
  });
  await flush();
}

export async function refreshEntitlement() {
  if (isMockAuth() || isMockPayments()) {
    const sub = getMockSub();
    useStore.getState().setEntitlement({ plan: sub.plan, proUntil: sub.proUntil });
    return;
  }
  const sb = supabase();
  if (!sb || !userId) return;
  const { data } = await sb.from("profiles").select("plan, pro_until").eq("id", userId).maybeSingle();
  if (data) useStore.getState().setEntitlement({ plan: data.plan, proUntil: data.pro_until });
}

export function setSyncUser(uid: string | null) {
  userId = uid;
}
