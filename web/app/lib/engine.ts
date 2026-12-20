/**
 * Routine-builder engine — TypeScript port of routine_engine.py with product changes:
 *  - Nadi Shodhana is always the first drill (relaxation + breathing).
 *  - Curriculum stage is derived from the *program week* (calendar week gated by adherence),
 *    not from completed_sessions // 6.
 *  - Self-ratings (1–10) replace mic diagnostics as the severity input.
 *  - Extra 7-minute free "Quick" tier.
 */
import { BOTTLENECKS, FOCUS_AREAS, PROFESSION_BY_KEY, PROFESSION_WEIGHTS, type Bottleneck } from "./catalog";
import { EXERCISES, EXERCISE_BY_ID, PASSAGES, SAFETY_RULES } from "./data";
import { pacerFor } from "./pacer";
import type { Difficulty, Exercise, Passage, Phase, Profile, Routine, RoutineBlock } from "./types";

export const PHASE_ORDER: Phase[] = [
  "1_release",
  "2_breath",
  "3_resonance_sovt",
  "4_pitch_range",
  "5_articulation",
  "6_applied_text",
  "7_cooldown",
];

type Shares = Record<Phase, number>;
const S = (r: number, b: number, s: number, p: number, a: number, t: number, c: number): Shares => ({
  "1_release": r,
  "2_breath": b,
  "3_resonance_sovt": s,
  "4_pitch_range": p,
  "5_articulation": a,
  "6_applied_text": t,
  "7_cooldown": c,
});

/** Phase time-share profiles per budget (sum = 1). Breath share includes the Nadi Shodhana anchor. */
const PHASE_BUDGET_SHARES: Record<number, Shares> = {
  5: S(0.2, 0.3, 0.25, 0, 0.25, 0, 0),
  7: S(0.14, 0.28, 0.22, 0.1, 0.26, 0, 0),
  10: S(0.12, 0.25, 0.2, 0.13, 0.2, 0.1, 0),
  15: S(0.1, 0.22, 0.18, 0.12, 0.16, 0.14, 0.08),
  20: S(0.1, 0.2, 0.18, 0.12, 0.16, 0.16, 0.08),
  25: S(0.1, 0.18, 0.18, 0.12, 0.16, 0.18, 0.08),
  30: S(0.1, 0.18, 0.17, 0.12, 0.16, 0.19, 0.08),
  40: S(0.1, 0.18, 0.17, 0.12, 0.15, 0.2, 0.08),
  50: S(0.09, 0.18, 0.17, 0.12, 0.15, 0.21, 0.08),
  60: S(0.09, 0.18, 0.16, 0.12, 0.15, 0.22, 0.08),
};

export function nearestBudget(min: number): number {
  const keys = Object.keys(PHASE_BUDGET_SHARES).map(Number);
  return keys.reduce((best, k) => (Math.abs(k - min) < Math.abs(best - min) ? k : best), keys[0]);
}

export type StageName = "foundation" | "expansion" | "mastery" | "maintenance";

export interface StageConfig {
  name: StageName;
  label: string;
  allowed: Set<Difficulty>;
  nadiRatio: [number, number, number]; // inhale-hold-exhale seconds
  aakarTargetSec: [number, number];
  twisterTempo: string;
  projection: string;
  maintenanceTheme?: string;
  maintenanceFocus?: Bottleneck[];
}

const MAINTENANCE_ROTATION: [string, Bottleneck[]][] = [
  ["Bass & Kharaj depth", ["Deep Bass & Resonance", "Pitch Control / Lowering Pitch"]],
  ["Crisp articulation & Nuqta", ["Word Clarity & Articulation"]],
  ["Long-sentence breath & phrasing", ["Breath Support & Long Sentences"]],
  ["Kaku, operative words & subtext", ["Sentence Emphasis & Prosody"]],
  ["Stamina & stage projection", ["Vocal Stamina (30-60 min)", "Vocal Cooldown & Recovery"]],
  ["Full integrated performance", [...BOTTLENECKS]],
];

export const COURSE_WEEKS = 13;

/** Nadi Shodhana breathing ratio for a given program week (W1–W13, maintenance). */
export function nadiRatioForWeek(week: number, retentionAllowed: boolean): [number, number, number] {
  let r: [number, number, number];
  if (week <= 2) r = [4, 0, 4];
  else if (week <= 4) r = [4, 0, 8];
  else if (week === 5) r = [4, 4, 4];
  else if (week <= 7) r = [4, 8, 8];
  else if (week <= 10) r = [6, 12, 12];
  else if (week <= COURSE_WEEKS) r = [8, 12, 12];
  else r = [6, 12, 12];
  if (!retentionAllowed && r[1] > 0) r = [4, 0, 8];
  return r;
}

export function stageForWeek(week: number, sessionIndex = 0): StageConfig {
  const base = {
    nadiRatio: nadiRatioForWeek(week, true),
  };
  if (week <= 4)
    return {
      ...base,
      name: "foundation",
      label: `Foundation · Week ${week}`,
      allowed: new Set(["Beginner"]),
      aakarTargetSec: [12, 16],
      twisterTempo: "60% slow, accuracy first — zero rushing",
      projection: "2 ft → 10 ft",
    };
  if (week <= 8)
    return {
      ...base,
      name: "expansion",
      label: `Expansion · Week ${week}`,
      allowed: new Set(["Beginner", "Intermediate"]),
      aakarTargetSec: [16, 22],
      twisterTempo: "Slow → natural → brisk 115% (reset on 2 fumbles)",
      projection: "10 ft → 15 ft → 20 ft",
    };
  if (week <= COURSE_WEEKS)
    return {
      ...base,
      name: "mastery",
      label: `Mastery · Week ${week}`,
      allowed: new Set(["Beginner", "Intermediate", "Advanced"]),
      aakarTargetSec: [22, 30],
      twisterTempo: "Full performance clarity at brisk tempo & projection",
      projection: "2 ft → 15 ft → 50+ ft",
    };
  const [theme, focus] = MAINTENANCE_ROTATION[sessionIndex % MAINTENANCE_ROTATION.length];
  return {
    ...base,
    name: "maintenance",
    label: `Maintenance · ${theme}`,
    allowed: new Set(["Beginner", "Intermediate", "Advanced"]),
    aakarTargetSec: [25, 30],
    twisterTempo: "Performance-ready articulation & cold-read precision",
    projection: "Full auditorium 50+ ft",
    maintenanceTheme: theme,
    maintenanceFocus: focus,
  };
}

/** Severity per bottleneck: 0.55 × self-rating severity + 0.30 × goal priority + 0.15 × profession weight. */
export function computeSeverities(profile: Pick<Profile, "focusAreas" | "ratings" | "profession">) {
  const diag: Partial<Record<Bottleneck, number>> = {};
  for (const f of FOCUS_AREAS) {
    const r = profile.ratings[f.key];
    if (typeof r === "number") diag[f.bottleneck] = Math.min(0.95, Math.max(0.05, (10 - r) / 10 + 0.05));
  }
  // Tension & cooldown are implied by stamina / pitch ratings.
  const stamina = diag["Vocal Stamina (30-60 min)"];
  if (stamina !== undefined) {
    diag["Vocal Cooldown & Recovery"] = stamina * 0.9;
    diag["Tension Release & Warm-up"] = stamina * 0.8;
  }
  const pitch = diag["Pitch Control / Lowering Pitch"];
  if (pitch !== undefined) diag["Tension Release & Warm-up"] = Math.max(diag["Tension Release & Warm-up"] ?? 0, pitch * 0.8);

  const selected = profile.focusAreas.map((k) => FOCUS_AREAS.find((f) => f.key === k)!.bottleneck);
  const weights = PROFESSION_WEIGHTS[profile.profession] ?? PROFESSION_WEIGHTS.other;
  const out = {} as Record<Bottleneck, number>;
  for (const b of BOTTLENECKS) {
    const d = diag[b] ?? 0.4;
    const idx = selected.indexOf(b);
    const goal = idx === -1 ? 0.2 : idx < 2 ? 1 : 0.6;
    out[b] = Math.round((0.55 * d + 0.3 * goal + 0.15 * (weights[b] ?? 0.5)) * 1000) / 1000;
  }
  return out;
}

export function blockedIds(flags: string[]): Set<string> {
  const set = new Set<string>();
  for (const rule of SAFETY_RULES) if (flags.includes(rule.flag)) rule.block_ids.forEach((id) => set.add(id));
  return set;
}

function langMatches(ex: Exercise, language: Profile["language"]) {
  if (ex.language_priority === "Both (P0/P1)" || language === "both") return true;
  return language === "hindi" ? ex.language_priority === "Hindi (P0)" : ex.language_priority === "English (P1)";
}

const FUNDAMENTAL_ANCHORS = new Set(["REL-04", "REL-01", "PRN-01", "PRN-07", "PRN-03", "STM-01", "CLD-01", "CLD-02"]);

export function scoreExercise(
  ex: Exercise,
  profile: Pick<Profile, "language" | "profession">,
  sev: Record<string, number>,
  stage: StageConfig,
  recent: Set<string>,
): number {
  let score = 45 * (sev[ex.primary_bottleneck] ?? 0.3);
  const sec = ex.secondary_bottlenecks.map((b) => sev[b] ?? 0);
  if (sec.length) score += 15 * Math.max(...sec);
  score += langMatches(ex, profile.language) ? 20 : 6;
  const tags = PROFESSION_BY_KEY[profile.profession]?.tags ?? [];
  if (ex.target_professions.includes("All Performers") || tags.some((t) => ex.target_professions.includes(t))) score += 10;
  if (stage.allowed.has(ex.difficulty)) {
    score += 10;
    if (stage.name === "expansion" && ex.difficulty === "Intermediate") score += 5;
    if ((stage.name === "mastery" || stage.name === "maintenance") && ex.difficulty === "Advanced") score += 6;
  } else score -= 25;
  if (stage.name === "maintenance" && stage.maintenanceFocus?.includes(ex.primary_bottleneck as Bottleneck)) score += 12;
  if (FUNDAMENTAL_ANCHORS.has(ex.id)) score += 6;
  else if (!recent.has(ex.id)) score += 8;
  else score -= 6;
  return Math.round(score * 100) / 100;
}

export function attachPassage(exId: string, language: Profile["language"], rotation: number): Passage | null {
  const matches = PASSAGES.filter((p) => p.target_exercise_ids.includes(exId));
  if (!matches.length) return null;
  const want = language === "english" ? "English (P1)" : "Hindi (P0)";
  const pool = matches.filter((p) => p.language === want);
  const list = pool.length ? pool : matches;
  return list[rotation % list.length];
}

function anchorDuration(totalSec: number): number {
  if (totalSec <= 300) return 75;
  if (totalSec <= 420) return 90;
  if (totalSec <= 600) return 120;
  if (totalSec <= 1200) return 180;
  if (totalSec <= 2400) return 240;
  return 300;
}

export interface BuildOptions {
  budgetMin: number;
  week: number;
  sessionIndex: number; // overall program session index (rotation / passages)
  recentIds?: string[];
}

/** Build a sequenced, time-exact routine. Nadi Shodhana always first. */
export function buildRoutine(profile: Profile, opts: BuildOptions): Routine {
  const budget = nearestBudget(opts.budgetMin);
  const totalSec = budget * 60;
  const stage = stageForWeek(opts.week, opts.sessionIndex);
  const sev = computeSeverities(profile);
  const blocked = blockedIds(profile.safetyFlags);
  const recent = new Set(opts.recentIds ?? []);
  const pool = EXERCISES.filter((e) => !blocked.has(e.id));
  const retentionAllowed = !blocked.has("PRN-02");

  // 1) Anchor: Nadi Shodhana (with retention from week 5 when safe).
  const anchorId = opts.week >= 5 && retentionAllowed ? "PRN-02" : "PRN-01";
  const anchorEx = EXERCISE_BY_ID[anchorId];
  const ratio = nadiRatioForWeek(opts.week, retentionAllowed);
  const aSec = anchorDuration(totalSec);
  const blocks: (RoutineBlock & { score: number })[] = [
    {
      key: `${anchorId}-0`,
      exerciseId: anchorId,
      title: anchorEx.name,
      subtitle: anchorEx.hindi_name,
      phase: "2_breath",
      durationSec: aSec,
      pacer: pacerFor(anchorId, { nadiRatio: ratio, aakarTargetSec: stage.aakarTargetSec }),
      note: `Ratio this week: ${ratio.join("-")} (inhale-hold-exhale)`,
      score: 999,
    },
  ];
  const used = new Set([anchorId, "PRN-01", "PRN-02"]);

  // 2) Phase allocation.
  const shares = PHASE_BUDGET_SHARES[budget];
  const phaseBudget = {} as Record<Phase, number>;
  for (const p of PHASE_ORDER) phaseBudget[p] = Math.round(totalSec * shares[p]);
  phaseBudget["2_breath"] -= aSec;
  if (phaseBudget["2_breath"] < 0) {
    const deficit = -phaseBudget["2_breath"];
    phaseBudget["2_breath"] = 0;
    phaseBudget["3_resonance_sovt"] -= Math.ceil(deficit / 2);
    phaseBudget["5_articulation"] -= Math.floor(deficit / 2);
  }

  const ordered: (RoutineBlock & { score: number })[] = [];
  let allocated = aSec;
  for (const phase of PHASE_ORDER) {
    const pb = phaseBudget[phase];
    if (pb < 45) continue;
    const ranked = pool
      .filter((e) => e.routine_phase === phase && !used.has(e.id))
      .map((e) => ({ e, s: scoreExercise(e, profile, sev, stage, recent) }))
      .sort((a, b) => b.s - a.s);
    let usedSec = 0;
    for (const { e, s } of ranked) {
      const remaining = pb - usedSec;
      if (remaining < 45) break;
      const rec = e.recommended_duration_min * 60;
      let dur: number;
      if (remaining >= rec) dur = rec;
      else if (remaining >= e.min_duration_sec) dur = Math.floor(remaining / 15) * 15;
      else if (usedSec === 0) dur = Math.max(45, Math.floor(remaining / 15) * 15);
      else break;
      const passage = attachPassage(e.id, profile.language, opts.sessionIndex);
      ordered.push({
        key: `${e.id}-${ordered.length + 1}`,
        exerciseId: e.id,
        title: e.name,
        subtitle: e.hindi_name,
        phase,
        durationSec: dur,
        passageId: passage?.passage_id ?? null,
        pacer: pacerFor(e.id, { nadiRatio: ratio, aakarTargetSec: stage.aakarTargetSec }),
        score: s,
      });
      used.add(e.id);
      usedSec += dur;
      allocated += dur;
    }
  }

  // 3) Absorb rounding remainder into the highest-relevance non-anchor block.
  const delta = totalSec - allocated;
  if (ordered.length && delta !== 0) {
    let best = 0;
    ordered.forEach((b, i) => {
      if (b.score > ordered[best].score) best = i;
    });
    ordered[best].durationSec = Math.max(30, ordered[best].durationSec + delta);
  } else if (!ordered.length) blocks[0].durationSec = totalSec;

  const all = [...blocks, ...ordered].map(({ score: _s, ...b }) => b);
  return {
    kind: "program",
    refId: `program:w${opts.week}:s${opts.sessionIndex}`,
    title: stage.label,
    totalSec: all.reduce((a, b) => a + b.durationSec, 0),
    blocks: all,
    meta: {
      stage: stage.name,
      week: opts.week,
      nadiRatio: ratio,
      aakarTargetSec: stage.aakarTargetSec,
      twisterTempo: stage.twisterTempo,
      projection: stage.projection,
      maintenanceTheme: stage.maintenanceTheme,
    },
  };
}

/** Free quick routine (5 or 7 min) — generic, no profile needed. */
export function buildQuickRoutine(minutes: 5 | 7, language: Profile["language"] = "both", flags: string[] = []): Routine {
  const profile: Profile = {
    profession: "other",
    goal: "confidence",
    focusAreas: ["clarity", "deep"],
    ratings: {},
    language,
    minutesPerDay: minutes,
    daysPerWeek: 5,
    safetyFlags: flags as Profile["safetyFlags"],
    createdAt: new Date().toISOString(),
    programStartDate: "",
    programWeek: 1,
    weekStartDate: "",
    repeatedWeeks: 0,
  };
  const r = buildRoutine(profile, { budgetMin: minutes, week: 1, sessionIndex: new Date().getDate() });
  return { ...r, kind: "quick", refId: `quick:${minutes}`, title: `${minutes}-minute Quick Warm-up` };
}

/** Which weekdays (0=Sun..6=Sat) are planned practice days for a given days/week commitment. */
export function plannedWeekdays(daysPerWeek: number): number[] {
  const map: Record<number, number[]> = {
    1: [6],
    2: [2, 5],
    3: [1, 3, 5],
    4: [1, 2, 4, 5],
    5: [1, 2, 3, 4, 5],
    6: [1, 2, 3, 4, 5, 6],
    7: [0, 1, 2, 3, 4, 5, 6],
  };
  return map[Math.min(7, Math.max(1, daysPerWeek))];
}

/** Build the whole week's plan: one routine per committed practice slot, rotating non-anchor drills. */
export function buildWeekPlan(profile: Profile, completedProgramSessions: number): Routine[] {
  const slots = Math.min(7, Math.max(1, profile.daysPerWeek));
  const startIndex = (profile.programWeek - 1) * slots;
  const plan: Routine[] = [];
  let recent: string[] = [];
  for (let i = 0; i < slots; i++) {
    const sessionIndex = profile.programWeek > COURSE_WEEKS ? completedProgramSessions + i : startIndex + i;
    const r = buildRoutine(profile, {
      budgetMin: profile.minutesPerDay,
      week: profile.programWeek,
      sessionIndex,
      recentIds: recent,
    });
    r.refId = `program:w${profile.programWeek}:d${i + 1}`;
    plan.push(r);
    recent = r.blocks.map((b) => b.exerciseId!).filter(Boolean);
  }
  return plan;
}
