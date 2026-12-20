/**
 * Improvement & level model (see docs/RESEARCH_AND_ARCHITECTURE.md §1.4).
 *
 *   W     = minutes/day × days/week
 *   dose  = 1 − e^(−W/106)                 diminishing returns
 *   freq  = min(1, days/6)^0.35            distributed practice
 *   g     = 0.22 × dose × freq             weekly gap-closing rate
 *   S'    = S + g × (100 − S)
 *
 * Calibrated so 20 min × 6 days halves the gap in ~30 days and closes ~88% by day 90.
 */
import { FOCUS_AREAS } from "./catalog";
import type { Checkpoint, FocusArea, Profile, SessionLog } from "./types";

export const G_MAX = 0.22;
export const TAU = 106;

export type Level = "Beginner" | "Intermediate" | "Expert";

export function levelFor(score: number): Level {
  if (score >= 80) return "Expert";
  if (score >= 50) return "Intermediate";
  return "Beginner";
}

export function weeklyRate(minutesPerWeek: number, daysPerWeek: number): number {
  if (minutesPerWeek <= 0 || daysPerWeek <= 0) return 0;
  const dose = 1 - Math.exp(-minutesPerWeek / TAU);
  const freq = Math.pow(Math.min(1, daysPerWeek / 6), 0.35);
  return G_MAX * dose * freq;
}

export function projectScore(start: number, minutesPerDay: number, daysPerWeek: number, weeks: number): number {
  const g = weeklyRate(minutesPerDay * daysPerWeek, daysPerWeek);
  return 100 - (100 - start) * Math.pow(1 - g, weeks);
}

export interface Projection {
  week: number;
  score: number;
  gain: number;
}

export function projectionSeries(start: number, minutesPerDay: number, daysPerWeek: number, weeks = 13): Projection[] {
  const g = weeklyRate(minutesPerDay * daysPerWeek, daysPerWeek);
  const out: Projection[] = [{ week: 0, score: start, gain: 0 }];
  let s = start;
  for (let w = 1; w <= weeks; w++) {
    const gain = g * (100 - s);
    s += gain;
    out.push({ week: w, score: s, gain });
  }
  return out;
}

export function ratingToScore(r: number | undefined): number {
  return Math.round((r ?? 4) * 10);
}

export function startScores(profile: Pick<Profile, "focusAreas" | "ratings">): Record<FocusArea, number> {
  const out = {} as Record<FocusArea, number>;
  for (const f of profile.focusAreas) out[f] = ratingToScore(profile.ratings[f]);
  return out;
}

/** Days → weeks helper for “after 30 days / after 90 days” copy. */
export const DAYS_30_WEEKS = 30 / 7;
export const DAYS_90_WEEKS = 90 / 7;

export function forecast(profile: Pick<Profile, "focusAreas" | "ratings" | "minutesPerDay" | "daysPerWeek">) {
  return profile.focusAreas.map((f) => {
    const s0 = ratingToScore(profile.ratings[f]);
    const d30 = projectScore(s0, profile.minutesPerDay, profile.daysPerWeek, DAYS_30_WEEKS);
    const d90 = projectScore(s0, profile.minutesPerDay, profile.daysPerWeek, DAYS_90_WEEKS);
    const firstWeekGain =
      weeklyRate(profile.minutesPerDay * profile.daysPerWeek, profile.daysPerWeek) * (100 - s0);
    return {
      area: f,
      label: FOCUS_AREAS.find((x) => x.key === f)!.label,
      start: s0,
      d30,
      d90,
      firstWeekGain,
      startLevel: levelFor(s0),
      level30: levelFor(d30),
      level90: levelFor(d90),
    };
  });
}

const DAY = 86400000;

/**
 * Estimated *current* score per focus area from what the user actually did (not what they promised).
 * Anchor = latest checkpoint re-rating or onboarding rating; then every elapsed week applies the
 * rate computed from that week's logged minutes and distinct practice days.
 */
export function estimateCurrentScores(profile: Profile, sessions: SessionLog[], checkpoints: Checkpoint[]) {
  const latest = [...checkpoints].sort((a, b) => b.date.localeCompare(a.date))[0];
  const anchorDate = new Date(latest?.date ?? profile.createdAt).getTime();
  const anchorRatings = { ...profile.ratings, ...(latest?.ratings ?? {}) };
  const now = Date.now();
  const scores = {} as Record<FocusArea, number>;
  for (const f of profile.focusAreas) scores[f] = ratingToScore(anchorRatings[f]);

  for (let t = anchorDate; t < now; t += 7 * DAY) {
    const end = Math.min(t + 7 * DAY, now);
    const inWeek = sessions.filter((s) => {
      const ts = new Date(s.startedAt).getTime();
      return ts >= t && ts < end;
    });
    const minutes = inWeek.reduce((a, s) => a + s.durationSec / 60, 0);
    const days = new Set(inWeek.map((s) => s.startedAt.slice(0, 10))).size;
    const partial = (end - t) / (7 * DAY);
    const g = weeklyRate(minutes / Math.max(partial, 0.0001), days / Math.max(partial, 0.0001)) * partial;
    for (const f of profile.focusAreas) scores[f] += g * (100 - scores[f]);
  }
  return scores;
}
