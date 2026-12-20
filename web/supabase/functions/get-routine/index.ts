import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

const FREE_PROGRAM_WEEKS = 2;
const FREE_MAX_BUDGET_MIN = 10;
const PHASE_ORDER = [
  "1_release",
  "2_breath",
  "3_resonance_sovt",
  "4_pitch_range",
  "5_articulation",
  "6_applied_text",
  "7_cooldown",
];

const PHASE_SHARES: Record<number, Record<string, number>> = {
  5: { "1_release": 0.2, "2_breath": 0.3, "3_resonance_sovt": 0.25, "4_pitch_range": 0, "5_articulation": 0.25, "6_applied_text": 0, "7_cooldown": 0 },
  7: { "1_release": 0.14, "2_breath": 0.28, "3_resonance_sovt": 0.22, "4_pitch_range": 0.1, "5_articulation": 0.26, "6_applied_text": 0, "7_cooldown": 0 },
  10: { "1_release": 0.12, "2_breath": 0.25, "3_resonance_sovt": 0.2, "4_pitch_range": 0.13, "5_articulation": 0.2, "6_applied_text": 0.1, "7_cooldown": 0 },
  15: { "1_release": 0.1, "2_breath": 0.22, "3_resonance_sovt": 0.18, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.14, "7_cooldown": 0.08 },
  20: { "1_release": 0.1, "2_breath": 0.2, "3_resonance_sovt": 0.18, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.16, "7_cooldown": 0.08 },
  25: { "1_release": 0.1, "2_breath": 0.18, "3_resonance_sovt": 0.18, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.18, "7_cooldown": 0.08 },
  30: { "1_release": 0.1, "2_breath": 0.18, "3_resonance_sovt": 0.17, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.19, "7_cooldown": 0.08 },
  40: { "1_release": 0.1, "2_breath": 0.18, "3_resonance_sovt": 0.17, "4_pitch_range": 0.12, "5_articulation": 0.15, "6_applied_text": 0.2, "7_cooldown": 0.08 },
  50: { "1_release": 0.09, "2_breath": 0.18, "3_resonance_sovt": 0.17, "4_pitch_range": 0.12, "5_articulation": 0.15, "6_applied_text": 0.21, "7_cooldown": 0.08 },
  60: { "1_release": 0.09, "2_breath": 0.18, "3_resonance_sovt": 0.16, "4_pitch_range": 0.12, "5_articulation": 0.15, "6_applied_text": 0.22, "7_cooldown": 0.08 },
};

const FOCUS_TO_BOTTLENECK: Record<string, string> = {
  clarity: "Word Clarity & Articulation",
  deep: "Deep Bass & Resonance",
  pitch: "Pitch Control / Lowering Pitch",
  breath: "Breath Support & Long Sentences",
  expression: "Sentence Emphasis & Prosody",
  stamina: "Vocal Stamina (30-60 min)",
};

const ANCHORS = new Set(["REL-04", "REL-01", "PRN-01", "PRN-07", "PRN-03", "STM-01", "CLD-01", "CLD-02"]);

function nearestBudget(min: number): number {
  const keys = Object.keys(PHASE_SHARES).map(Number);
  return keys.reduce((b, k) => (Math.abs(k - min) < Math.abs(b - min) ? k : b), keys[0]);
}

function nadiRatio(week: number, retentionAllowed: boolean): [number, number, number] {
  let r: [number, number, number] =
    week <= 2 ? [4, 0, 4] : week <= 4 ? [4, 0, 8] : week === 5 ? [4, 4, 4] : week <= 7 ? [4, 8, 8] : week <= 10 ? [6, 12, 12] : [8, 12, 12];
  if (!retentionAllowed && r[1] > 0) r = [4, 0, 8];
  return r;
}

function anchorDuration(totalSec: number): number {
  if (totalSec <= 300) return 75;
  if (totalSec <= 420) return 90;
  if (totalSec <= 600) return 120;
  if (totalSec <= 1200) return 180;
  if (totalSec <= 2400) return 240;
  return 300;
}

interface ExRow {
  id: string;
  name: string;
  hindi_name: string;
  language_priority: string;
  primary_bottleneck: string;
  secondary_bottlenecks: string[];
  routine_phase: string;
  target_professions: string[];
  difficulty: string;
  min_duration_sec: number;
  recommended_duration_min: number;
  instructions: string;
  exact_drill_text_or_ratios: string;
  mechanism: string;
  common_mistakes_and_safety: string;
  contraindications: string[];
  safe_swap_id: string | null;
  diagnostic_links: string[];
  source_name: string;
  source_url: string;
  is_loud: boolean;
}

function buildServerRoutine(
  exercises: ExRow[],
  passages: { passage_id: string; language: string; target_exercise_ids: string[]; payload: Record<string, unknown> }[],
  safetyRules: { flag: string; block_ids: string[] }[],
  opts: {
    budgetMin: number;
    week: number;
    sessionIndex: number;
    language: string;
    focusAreas: string[];
    ratings: Record<string, number>;
    safetyFlags: string[];
    quietMode: boolean;
    recentIds: string[];
  },
) {
  const budget = nearestBudget(opts.budgetMin);
  const totalSec = budget * 60;
  const blocked = new Set<string>();
  for (const r of safetyRules) if (opts.safetyFlags.includes(r.flag)) r.block_ids.forEach((id) => blocked.add(id));

  const pool = exercises.filter((e) => !blocked.has(e.id) && (!opts.quietMode || !e.is_loud));
  const retentionAllowed = !blocked.has("PRN-02");
  const anchorId = opts.week >= 5 && retentionAllowed ? "PRN-02" : "PRN-01";
  const anchor = exercises.find((e) => e.id === anchorId) ?? pool[0];
  const ratio = nadiRatio(opts.week, retentionAllowed);
  const aSec = anchorDuration(totalSec);

  const selectedBottlenecks = opts.focusAreas.map((f) => FOCUS_TO_BOTTLENECK[f]).filter(Boolean);
  const sev: Record<string, number> = {};
  for (const [k, b] of Object.entries(FOCUS_TO_BOTTLENECK)) {
    const r = opts.ratings[k];
    const d = typeof r === "number" ? Math.min(0.95, Math.max(0.05, (10 - r) / 10 + 0.05)) : 0.4;
    const idx = selectedBottlenecks.indexOf(b);
    const goal = idx === -1 ? 0.2 : idx < 2 ? 1 : 0.6;
    sev[b] = 0.55 * d + 0.3 * goal + 0.15 * 0.75;
  }

  const allowedDiff = opts.week <= 4 ? new Set(["Beginner"]) : opts.week <= 8 ? new Set(["Beginner", "Intermediate"]) : new Set(["Beginner", "Intermediate", "Advanced"]);
  const recent = new Set(opts.recentIds);

  const score = (e: ExRow) => {
    let s = 45 * (sev[e.primary_bottleneck] ?? 0.35);
    if (e.secondary_bottlenecks.length) s += 15 * Math.max(...e.secondary_bottlenecks.map((b) => sev[b] ?? 0));
    const langOk =
      e.language_priority === "Both (P0/P1)" ||
      opts.language === "both" ||
      (opts.language === "hindi" ? e.language_priority === "Hindi (P0)" : e.language_priority === "English (P1)");
    s += langOk ? 20 : 6;
    s += allowedDiff.has(e.difficulty) ? 10 : -25;
    if (ANCHORS.has(e.id)) s += 6;
    else if (!recent.has(e.id)) s += 8;
    else s -= 6;
    return s;
  };

  const shares = PHASE_SHARES[budget];
  const phaseBudget: Record<string, number> = {};
  for (const p of PHASE_ORDER) phaseBudget[p] = Math.round(totalSec * shares[p]);
  phaseBudget["2_breath"] -= aSec;
  if (phaseBudget["2_breath"] < 0) {
    const def = -phaseBudget["2_breath"];
    phaseBudget["2_breath"] = 0;
    phaseBudget["3_resonance_sovt"] -= Math.ceil(def / 2);
    phaseBudget["5_articulation"] -= Math.floor(def / 2);
  }

  const used = new Set([anchorId, "PRN-01", "PRN-02"]);
  const ordered: { exercise: ExRow; durationSec: number; passage: Record<string, unknown> | null; score: number }[] = [];
  let allocated = aSec;

  for (const phase of PHASE_ORDER) {
    const pb = phaseBudget[phase];
    if (pb < 45) continue;
    const ranked = pool
      .filter((e) => e.routine_phase === phase && !used.has(e.id))
      .map((e) => ({ e, s: score(e) }))
      .sort((a, b) => b.s - a.s);
    let usedSec = 0;
    for (const { e, s } of ranked) {
      const rem = pb - usedSec;
      if (rem < 45) break;
      const rec = e.recommended_duration_min * 60;
      let dur: number;
      if (rem >= rec) dur = rec;
      else if (rem >= e.min_duration_sec) dur = Math.floor(rem / 15) * 15;
      else if (usedSec === 0) dur = Math.max(45, Math.floor(rem / 15) * 15);
      else break;
      const wantLang = opts.language === "english" ? "English (P1)" : "Hindi (P0)";
      const pMatches = passages.filter((p) => p.target_exercise_ids.includes(e.id));
      const langP = pMatches.filter((p) => p.language === wantLang);
      const pickedP = (langP.length ? langP : pMatches)[opts.sessionIndex % Math.max(1, (langP.length ? langP : pMatches).length)];
      ordered.push({ exercise: e, durationSec: dur, passage: pickedP?.payload ?? null, score: s });
      used.add(e.id);
      usedSec += dur;
      allocated += dur;
    }
  }

  const delta = totalSec - allocated;
  if (ordered.length && delta !== 0) {
    let best = 0;
    ordered.forEach((b, i) => {
      if (b.score > ordered[best].score) best = i;
    });
    ordered[best].durationSec = Math.max(30, ordered[best].durationSec + delta);
  }

  const blocks = [
    {
      key: `${anchor.id}-0`,
      exerciseId: anchor.id,
      durationSec: aSec,
      note: `Ratio this week: ${ratio.join("-")} (inhale-hold-exhale)`,
      exercise: anchor,
      passage: null,
    },
    ...ordered.map((o, i) => ({
      key: `${o.exercise.id}-${i + 1}`,
      exerciseId: o.exercise.id,
      durationSec: o.durationSec,
      exercise: o.exercise,
      passage: o.passage,
    })),
  ];

  return {
    totalSec: blocks.reduce((a, b) => a + b.durationSec, 0),
    nadiRatio: ratio,
    aakarTargetSec: opts.week <= 4 ? [12, 16] : opts.week <= 8 ? [16, 22] : [22, 30],
    blocks,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const admin = createClient(supabaseUrl, serviceKey);

  let userId: string | null = null;
  let isPro = false;

  if (authHeader.startsWith("Bearer ")) {
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (user) {
      userId = user.id;
      const { data: prof } = await admin.from("profiles").select("plan, pro_until").eq("id", user.id).maybeSingle();
      isPro = prof?.plan === "pro" && !!prof?.pro_until && new Date(prof.pro_until).getTime() > Date.now();
    }
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "quick");

  // 1) Pro-only full catalog or individual exercise detail
  if (action === "catalog" || action === "exercise") {
    if (!userId || !isPro) {
      return json({ error: "Active Pro subscription required to browse the exercise bank." }, 403);
    }
    if (action === "catalog") {
      const { data, error } = await admin.from("exercises").select("*").order("id");
      if (error) return json({ error: error.message }, 500);
      return json({ exercises: data });
    }
    const id = String(body.id ?? "").toUpperCase();
    const { data: ex } = await admin.from("exercises").select("*").eq("id", id).maybeSingle();
    if (!ex) return json({ error: "Exercise not found" }, 404);
    const { data: passages } = await admin.from("passages").select("payload").contains("target_exercise_ids", [ex.id]);
    const { data: related } = await admin
      .from("exercises")
      .select("id, name, hindi_name, difficulty")
      .eq("primary_bottleneck", ex.primary_bottleneck)
      .neq("id", ex.id)
      .limit(4);
    return json({ exercise: ex, passages: (passages ?? []).map((p) => p.payload), related: related ?? [] });
  }

  // 2) Fetch backend exercises/passages/rules internally (never returned in full to non-Pro clients)
  const [{ data: exercises }, { data: passages }, { data: safetyRules }] = await Promise.all([
    admin.from("exercises").select("*"),
    admin.from("passages").select("passage_id, language, target_exercise_ids, payload"),
    admin.from("safety_rules").select("flag, block_ids"),
  ]);

  if (!exercises?.length) return json({ error: "Exercise bank not seeded." }, 500);

  // 3) Free 5-min quick warm-up (returns ONLY ~4 drills for that 5-min session)
  if (action === "quick") {
    const out = buildServerRoutine(exercises as ExRow[], passages ?? [], safetyRules ?? [], {
      budgetMin: 5,
      week: 1,
      sessionIndex: new Date().getDate(),
      language: String(body.language ?? "both"),
      focusAreas: ["clarity", "deep"],
      ratings: {},
      safetyFlags: Array.isArray(body.safetyFlags) ? (body.safetyFlags as string[]) : [],
      quietMode: Boolean(body.quietMode),
      recentIds: [],
    });
    return json({ kind: "quick", refId: "quick:5", title: "5-minute Quick Warm-up", ...out });
  }

  // 4) Personalized program routine (strict server-side Free vs Pro enforcement)
  if (action === "program") {
    const requestedWeek = Math.max(1, Number(body.week ?? 1));
    const requestedMin = Math.max(5, Number(body.minutesPerDay ?? 10));
    if (!isPro && requestedWeek > FREE_PROGRAM_WEEKS) {
      return json({ error: `Free tier covers Weeks 1–${FREE_PROGRAM_WEEKS}. Upgrade to Pro for Weeks 3–13.` }, 403);
    }
    const effectiveMin = isPro ? requestedMin : Math.min(requestedMin, FREE_MAX_BUDGET_MIN);
    const out = buildServerRoutine(exercises as ExRow[], passages ?? [], safetyRules ?? [], {
      budgetMin: effectiveMin,
      week: requestedWeek,
      sessionIndex: Math.max(0, Number(body.sessionIndex ?? 0)),
      language: String(body.language ?? "hindi"),
      focusAreas: Array.isArray(body.focusAreas) ? (body.focusAreas as string[]) : ["clarity"],
      ratings: (body.ratings as Record<string, number>) ?? {},
      safetyFlags: Array.isArray(body.safetyFlags) ? (body.safetyFlags as string[]) : [],
      quietMode: Boolean(body.quietMode),
      recentIds: Array.isArray(body.recentIds) ? (body.recentIds as string[]) : [],
    });
    return json({ kind: "program", week: requestedWeek, minutesPerDay: effectiveMin, ...out });
  }

  // 4b) Full week plan (returns up to 7 hydrated sessions in 1 call; enforces Free limits)
  if (action === "week") {
    const requestedWeek = Math.max(1, Number(body.week ?? 1));
    const requestedMin = Math.max(5, Number(body.minutesPerDay ?? 10));
    const daysPerWeek = Math.max(1, Math.min(7, Number(body.daysPerWeek ?? 5)));
    if (!isPro && requestedWeek > FREE_PROGRAM_WEEKS) {
      return json({ error: `Free tier covers Weeks 1–${FREE_PROGRAM_WEEKS}. Upgrade to Pro for Weeks 3–13.` }, 403);
    }
    const effectiveMin = isPro ? requestedMin : Math.min(requestedMin, FREE_MAX_BUDGET_MIN);
    const startIdx = Math.max(0, Number(body.startSessionIndex ?? 0));
    const recentIds: string[] = [];
    const routines = [];
    for (let d = 0; d < daysPerWeek; d++) {
      const out = buildServerRoutine(exercises as ExRow[], passages ?? [], safetyRules ?? [], {
        budgetMin: effectiveMin,
        week: requestedWeek,
        sessionIndex: startIdx + d,
        language: String(body.language ?? "hindi"),
        focusAreas: Array.isArray(body.focusAreas) ? (body.focusAreas as string[]) : ["clarity"],
        ratings: (body.ratings as Record<string, number>) ?? {},
        safetyFlags: Array.isArray(body.safetyFlags) ? (body.safetyFlags as string[]) : [],
        quietMode: Boolean(body.quietMode),
        recentIds,
      });
      for (const b of out.blocks) {
        if (b.exerciseId && !ANCHORS.has(b.exerciseId)) recentIds.push(b.exerciseId);
      }
      if (recentIds.length > 10) recentIds.splice(0, recentIds.length - 10);
      routines.push({
        kind: "program",
        refId: `program:w${requestedWeek}:d${d + 1}`,
        title: requestedWeek > 13 ? `Maintenance · Day ${d + 1}` : `Week ${requestedWeek} · Day ${d + 1}`,
        totalSec: out.totalSec,
        blocks: out.blocks,
        meta: {
          week: requestedWeek,
          nadiRatio: out.nadiRatio,
          aakarTargetSec: out.aakarTargetSec,
          twisterTempo: requestedWeek <= 4 ? "Slow & crisp" : requestedWeek <= 8 ? "Medium tempo" : "Performance speed",
        },
      });
    }
    return json({ week: requestedWeek, minutesPerDay: effectiveMin, routines });
  }

  // 5) Hydrate specific exercise IDs for a user's saved custom routine (max 15 IDs)
  if (action === "hydrate") {
    const ids = (Array.isArray(body.ids) ? (body.ids as string[]) : []).slice(0, 15);
    const subset = (exercises as ExRow[]).filter((e) => ids.includes(e.id));
    return json({ exercises: subset });
  }

  return json({ error: "Unknown action" }, 400);
});
