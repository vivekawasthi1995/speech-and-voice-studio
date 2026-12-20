import { beforeEach, describe, expect, it } from "vitest";
import { cleanReferenceWords } from "~/lib/analyzer";
import { FOCUS_AREAS, FREE_MAX_BUDGET_MIN, FREE_PROGRAM_WEEKS, GOALS, PROFESSIONS } from "~/lib/catalog";
import { analyzePcm } from "~/lib/dsp";
import { addDays, ymd } from "~/lib/dates";
import { buildQuickRoutine, buildRoutine, buildWeekPlan, PHASE_ORDER } from "~/lib/engine";
import { pacerFor, PACER_IDS } from "~/lib/pacer";
import { estimateCurrentScores, forecast, levelFor, projectScore } from "~/lib/progress";
import { useStore } from "~/lib/store";
import type { Profile, SafetyFlag } from "~/lib/types";
import { computeStats } from "~/lib/useProgram";
import { EXERCISES, PASSAGES, SAFETY_RULES } from "~/lib/data";
import { dueCheckpoint } from "~/components/Checkpoint";

const baseProfile: Profile = {
  profession: "actor",
  goal: "audition",
  focusAreas: FOCUS_AREAS.map((f) => f.key), // all 6 focus areas
  ratings: { clarity: 3, deep: 4, pitch: 5, breath: 5, expression: 4, stamina: 6 },
  language: "hindi",
  minutesPerDay: 20,
  daysPerWeek: 6,
  safetyFlags: [],
  createdAt: new Date(Date.now() - 14 * 86400_000).toISOString(),
  programStartDate: addDays(ymd(), -14),
  programWeek: 1,
  weekStartDate: addDays(ymd(), -14),
  repeatedWeeks: 0,
};

describe("Exercise & Passage Banks", () => {
  it("contains 71 exercises with required tags and 10 passages", () => {
    expect(EXERCISES.length).toBe(71);
    expect(PASSAGES.length).toBe(10);
    for (const ex of EXERCISES) {
      expect(ex.id).toBeTruthy();
      expect(["Hindi (P0)", "English (P1)", "Both (P0/P1)"]).toContain(ex.language_priority);
      expect(["Beginner", "Intermediate", "Advanced"]).toContain(ex.difficulty);
      expect(ex.target_professions.length).toBeGreaterThan(0);
    }
  });

  it("exposes merged actor/goal onboarding options and 2-week 5-10 min free limits", () => {
    expect(PROFESSIONS.map((p) => p.key)).toContain("actor");
    expect(PROFESSIONS.map((p) => p.key)).not.toContain("stage_actor");
    expect(PROFESSIONS.map((p) => p.key)).not.toContain("screen_actor");
    expect(GOALS.map((g) => g.key)).toEqual(["audition", "talks", "content", "confidence"]);
    expect(FREE_PROGRAM_WEEKS).toBe(2);
    expect(FREE_MAX_BUDGET_MIN).toBe(10);
  });

  it("provides valid breath pacer cycles for all registered pacer drills", () => {
    for (const id of PACER_IDS) {
      const steps = pacerFor(id, { nadiRatio: [4, 4, 8], aakarTargetSec: [16, 22] });
      expect(steps && steps.length).toBeGreaterThan(0);
      for (const s of steps!) {
        expect(s.sec).toBeGreaterThan(0);
        expect(s.label.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("Routine Engine", () => {
  it("always starts with Nadi Shodhana, keeps exact budgets, and maintains strict phase order", () => {
    const budgets = [5, 7, 10, 15, 20, 25, 30, 40, 50, 60];
    for (const week of [1, 4, 5, 8, 9, 13, 14, 18]) {
      for (const b of budgets) {
        const r = buildRoutine({ ...baseProfile, minutesPerDay: b }, { budgetMin: b, week, sessionIndex: week * 5 });
        expect(r.totalSec).toBe(b * 60);
        expect(r.blocks[0].exerciseId).toBe(week >= 5 ? "PRN-02" : "PRN-01");
        expect(r.blocks[0].pacer?.length).toBeGreaterThan(0);

        const phaseIdx = r.blocks.slice(1).map((x) => PHASE_ORDER.indexOf(x.phase!));
        expect(phaseIdx).toEqual([...phaseIdx].sort((a, c) => a - c));
      }
    }
  });

  it("enforces all 6 safety screener auto-swap rules without exception", () => {
    for (const rule of SAFETY_RULES) {
      const r = buildRoutine(
        { ...baseProfile, safetyFlags: [rule.flag as SafetyFlag], minutesPerDay: 60 },
        { budgetMin: 60, week: 10, sessionIndex: 50 },
      );
      const ids = new Set(r.blocks.map((b) => b.exerciseId));
      for (const blocked of rule.block_ids) {
        expect(ids.has(blocked)).toBe(false);
      }
    }
  });

  it("builds rotating weekly plans and free 5/7-min quick warm-ups", () => {
    const weekPlan = buildWeekPlan({ ...baseProfile, daysPerWeek: 5, minutesPerDay: 15 }, 0);
    expect(weekPlan).toHaveLength(5);
    expect(weekPlan.every((r) => r.totalSec === 900)).toBe(true);

    expect(buildQuickRoutine(5).totalSec).toBe(300);
    expect(buildQuickRoutine(7).totalSec).toBe(420);
  });
});

describe("Improvement & Grading Model", () => {
  it("calibrates 20m x 6d to ~50% gap closure by day 30 and Expert by day 90", () => {
    const d30 = projectScore(30, 20, 6, 30 / 7);
    const d90 = projectScore(30, 20, 6, 90 / 7);
    expect(d30).toBeGreaterThan(60);
    expect(d30).toBeLessThan(70);
    expect(levelFor(30)).toBe("Beginner");
    expect(levelFor(d30)).toBe("Intermediate");
    expect(levelFor(d90)).toBe("Expert");
  });

  it("respects monotonic dose-response across commitment levels", () => {
    const low = projectScore(30, 5, 5, 30 / 7);
    const mid = projectScore(30, 20, 6, 30 / 7);
    const high = projectScore(30, 60, 7, 30 / 7);
    expect(low).toBeLessThan(mid);
    expect(mid).toBeLessThan(high);
  });

  it("re-anchors current score estimate on checkpoints and actual logged practice", () => {
    const f = forecast(baseProfile);
    expect(f).toHaveLength(6);
    expect(f[0].firstWeekGain).toBeGreaterThan(0);

    const est = estimateCurrentScores(
      baseProfile,
      [
        {
          id: "s1",
          startedAt: new Date(Date.now() - 2 * 86400_000).toISOString(),
          endedAt: new Date(Date.now() - 2 * 86400_000 + 1200_000).toISOString(),
          durationSec: 1200,
          kind: "program",
          refId: "program:w1:d1",
          title: "Week 1",
          programWeek: 1,
          exerciseIds: ["PRN-01"],
          completed: true,
        },
      ],
      [{ week: 5, date: new Date(Date.now() - 5 * 86400_000).toISOString(), ratings: { clarity: 7 } }],
    );
    expect(est.clarity).toBeGreaterThanOrEqual(70);
  });
});

describe("Store Integration & Weekly Progression", () => {
  beforeEach(() => {
    useStore.getState().clearLocal();
  });

  it("advances program week when >=60% of committed days were completed, otherwise repeats", () => {
    const start = addDays(ymd(), -7);
    useStore.setState({
      profile: { ...baseProfile, daysPerWeek: 5, programWeek: 1, weekStartDate: start, repeatedWeeks: 0 },
    });

    // Only 1 session out of 5 days (< 60%) -> repeat week
    useStore.getState().logSession({
      startedAt: `${addDays(start, 1)}T08:00:00.000Z`,
      endedAt: `${addDays(start, 1)}T08:15:00.000Z`,
      durationSec: 900,
      kind: "program",
      refId: "program:w1:d1",
      title: "Day 1",
      programWeek: 1,
      exerciseIds: ["PRN-01"],
      completed: true,
    });
    const resRepeat = useStore.getState().advanceWeekIfDue();
    expect(resRepeat.repeated).toBe(1);
    expect(useStore.getState().profile?.programWeek).toBe(1);

    // Reset week start to 7 days ago and log 3 distinct days (>= 60% of 5) -> advance to week 2
    useStore.setState({
      profile: { ...baseProfile, daysPerWeek: 5, programWeek: 1, weekStartDate: start, repeatedWeeks: 0 },
      sessions: [],
    });
    for (const offset of [0, 2, 4]) {
      useStore.getState().logSession({
        startedAt: `${addDays(start, offset)}T07:30:00.000Z`,
        endedAt: `${addDays(start, offset)}T07:50:00.000Z`,
        durationSec: 1200,
        kind: "program",
        refId: `program:w1:d${offset + 1}`,
        title: "Day",
        programWeek: 1,
        exerciseIds: ["PRN-01"],
        completed: true,
      });
    }
    const resAdv = useStore.getState().advanceWeekIfDue();
    expect(resAdv.advanced).toBe(1);
    expect(useStore.getState().profile?.programWeek).toBe(2);
  });

  it("manages custom routines, vocab bank, checkpoints, and dashboard stats", () => {
    const r = useStore.getState().saveRoutine({
      name: "Audition 3-min",
      items: [{ key: "k1", exerciseId: "REL-04", title: "Yawn-Sigh", durationSec: 60 }],
    });
    expect(useStore.getState().customRoutines).toHaveLength(1);
    useStore.getState().deleteRoutine(r.id);
    expect(useStore.getState().customRoutines).toHaveLength(0);

    useStore.getState().saveVocab({ kind: "twister", language: "hindi", text: "कच्चा पापड़ पक्का पापड़" });
    const vId = useStore.getState().vocab[0].id;
    useStore.getState().bumpVocab([vId]);
    expect(useStore.getState().vocab[0].practiceCount).toBe(1);

    expect(dueCheckpoint(5, [])).toBe(5);
    useStore.getState().addCheckpoint({ week: 5, date: new Date().toISOString(), ratings: { clarity: 6 } });
    expect(dueCheckpoint(5, useStore.getState().checkpoints)).toBeNull();
    expect(dueCheckpoint(9, useStore.getState().checkpoints)).toBe(9);

    const todayIso = new Date().toISOString();
    useStore.getState().logSession({
      startedAt: todayIso,
      endedAt: todayIso,
      durationSec: 600,
      kind: "quick",
      refId: "quick:5",
      title: "5-min Warm-up",
      programWeek: null,
      exerciseIds: ["PRN-01"],
      completed: true,
    });
    const stats = computeStats(useStore.getState().sessions);
    expect(stats.streak).toBe(1);
    expect(stats.daysPracticed7).toBe(1);
    expect(stats.totalSessions).toBe(1);
    expect(stats.usualTime).toBeTruthy();
  });
});

describe("Browser DSP Acoustic Metrics & Text Cleaner", () => {
  it("extracts pitch (no octave halving), pauses, and end-of-phrase volume drop from PCM", () => {
    const sr = 16000;
    const dur = 1.6;
    const samples = new Float32Array(sr * dur);
    for (let i = 0; i < samples.length; i++) {
      const t = i / sr;
      if (t >= 0.65 && t <= 1.0) {
        samples[i] = 0;
      } else {
        const env = t < 1.3 ? 0.55 : 0.22;
        samples[i] = env * Math.sin(2 * Math.PI * 140 * t);
      }
    }
    const m = analyzePcm(samples, sr, 4);
    expect(m.duration_sec).toBeCloseTo(1.6, 1);
    expect(m.pitch_median_hz).toBeGreaterThan(134);
    expect(m.pitch_median_hz).toBeLessThan(146);
    expect(m.pause_count).toBeGreaterThanOrEqual(1);
    expect(m.end_volume_drop_db).toBeLessThan(-2);
    expect(m.longest_sustain_sec).toBeGreaterThan(0.5);
  });

  it("strips passage markdown cues while preserving Devanagari and English words", () => {
    const words = cleanReferenceWords("*Chest* हमारे पास **समय** की / कमी // नहीं है।");
    expect(words).toEqual(["हमारे", "पास", "समय", "की", "कमी", "नहीं", "है"]);
  });
});
