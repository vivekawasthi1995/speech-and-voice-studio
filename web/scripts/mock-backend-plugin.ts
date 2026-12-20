import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

/**
 * Local Node-only middleware matching Supabase Edge Function `get-routine`.
 * Reads the 71-exercise bank & 10 passages strictly on the Node server so they
 * are NEVER bundled into the browser client JS even in local mock/test mode.
 */

interface ExRow {
  id: string;
  name: string;
  hindi_name: string;
  language_priority: string;
  primary_bottleneck: string;
  secondary_bottlenecks: string[];
  category: string;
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
}

interface PassageRow {
  passage_id: string;
  language: string;
  target_exercise_ids: string[];
  [k: string]: unknown;
}

interface SafetyRuleRow {
  flag: string;
  block_ids: string[];
}

const LOUD_IDS = new Set([
  "STM-05", "STM-06", "STM-07", "STM-08",
  "PRO-04", "PRO-05", "RES-04", "RES-08", "BRTH-05",
]);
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

let cached: { exercises: ExRow[]; passages: PassageRow[]; safetyRules: SafetyRuleRow[] } | null = null;
function loadBank() {
  if (cached) return cached;
  const repoRoot = resolve(import.meta.dirname, "../..");
  const exJson = JSON.parse(readFileSync(resolve(repoRoot, "voice_speech_exercise_bank.json"), "utf8"));
  const pJson = JSON.parse(readFileSync(resolve(repoRoot, "practice_passages_bank.json"), "utf8"));
  cached = {
    exercises: exJson.exercises as ExRow[],
    passages: pJson.passages as PassageRow[],
    safetyRules: (exJson.safety_screener_rules ?? []) as SafetyRuleRow[],
  };
  return cached;
}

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

function buildRoutineServer(opts: {
  budgetMin: number;
  week: number;
  sessionIndex: number;
  language: string;
  focusAreas: string[];
  ratings: Record<string, number>;
  safetyFlags: string[];
  quietMode: boolean;
  recentIds: string[];
}) {
  const { exercises, passages, safetyRules } = loadBank();
  const budget = nearestBudget(opts.budgetMin);
  const totalSec = budget * 60;
  const blocked = new Set<string>();
  for (const r of safetyRules) if (opts.safetyFlags.includes(r.flag)) r.block_ids.forEach((id) => blocked.add(id));

  const pool = exercises.filter((e) => !blocked.has(e.id) && (!opts.quietMode || !LOUD_IDS.has(e.id)));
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
  const ordered: { exercise: ExRow; durationSec: number; passage: PassageRow | null; score: number }[] = [];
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
      ordered.push({ exercise: e, durationSec: dur, passage: pickedP ?? null, score: s });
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

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function attachMiddleware(middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void }) {
  middlewares.use(async (req, res, next) => {
    const url = req.url ?? "";
    if (!url.startsWith("/api/content/")) return next();
    if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });

    const body = await readJsonBody(req);
    const isPro = req.headers["x-mock-pro"] === "true";
    const { exercises, passages } = loadBank();

    if (url.startsWith("/api/content/catalog")) {
      if (!isPro) return sendJson(res, 403, { error: "Active Pro subscription required to browse the exercise bank." });
      return sendJson(res, 200, { exercises });
    }

    if (url.startsWith("/api/content/exercise")) {
      if (!isPro) return sendJson(res, 403, { error: "Active Pro subscription required to view full exercise details." });
      const id = String(body.id ?? "").toUpperCase();
      const ex = exercises.find((e) => e.id.toUpperCase() === id);
      if (!ex) return sendJson(res, 404, { error: "Exercise not found" });
      const exPassages = passages.filter((p) => p.target_exercise_ids.includes(ex.id));
      const related = exercises
        .filter((e) => e.id !== ex.id && e.primary_bottleneck === ex.primary_bottleneck)
        .slice(0, 4)
        .map((e) => ({ id: e.id, name: e.name, hindi_name: e.hindi_name, difficulty: e.difficulty }));
      return sendJson(res, 200, { exercise: ex, passages: exPassages, related });
    }

    if (url.startsWith("/api/content/hydrate")) {
      const ids = (Array.isArray(body.ids) ? (body.ids as string[]) : []).slice(0, 15);
      return sendJson(res, 200, { exercises: exercises.filter((e) => ids.includes(e.id)) });
    }

    if (url.startsWith("/api/content/routine")) {
      const action = String(body.action ?? "quick");
      if (action === "quick") {
        const min = Number(body.minutes ?? 5) === 7 ? 7 : 5;
        const out = buildRoutineServer({
          budgetMin: min,
          week: 1,
          sessionIndex: new Date().getDate(),
          language: String(body.language ?? "both"),
          focusAreas: ["clarity", "deep"],
          ratings: {},
          safetyFlags: Array.isArray(body.safetyFlags) ? (body.safetyFlags as string[]) : [],
          quietMode: Boolean(body.quietMode),
          recentIds: [],
        });
        return sendJson(res, 200, { kind: "quick", refId: `quick:${min}`, title: `${min}-minute Quick Warm-up`, ...out });
      }

      if (action === "week") {
        const requestedWeek = Math.max(1, Number(body.week ?? 1));
        const requestedMin = Math.max(5, Number(body.minutesPerDay ?? 10));
        const daysPerWeek = Math.max(1, Math.min(7, Number(body.daysPerWeek ?? 5)));
        if (!isPro && requestedWeek > FREE_PROGRAM_WEEKS) {
          return sendJson(res, 403, { error: `Free tier covers Weeks 1–${FREE_PROGRAM_WEEKS}. Upgrade to Pro for Weeks 3–13.` });
        }
        const effectiveMin = isPro ? requestedMin : Math.min(requestedMin, FREE_MAX_BUDGET_MIN);
        const startIdx = Math.max(0, Number(body.startSessionIndex ?? 0));
        const recentIds: string[] = [];
        const routines = [];
        for (let d = 0; d < daysPerWeek; d++) {
          const out = buildRoutineServer({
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
        return sendJson(res, 200, { week: requestedWeek, minutesPerDay: effectiveMin, routines });
      }
    }

    return sendJson(res, 404, { error: "Unknown content endpoint" });
  });
}

export function mockBackendPlugin(): Plugin {
  return {
    name: "vss-mock-content-backend",
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}
