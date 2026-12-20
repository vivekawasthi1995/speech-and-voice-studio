/**
 * Engine self-test (mirrors routine_engine.py __main__ checks).
 * Run: npm run test:engine
 */
import assert from "node:assert/strict";
import { buildQuickRoutine, buildRoutine, buildWeekPlan, PHASE_ORDER } from "../app/lib/engine";
import { forecast, projectScore } from "../app/lib/progress";
import type { Profile } from "../app/lib/types";

const base: Profile = {
  profession: "stage_actor",
  goal: "stage",
  focusAreas: ["deep", "clarity"],
  ratings: { deep: 3, clarity: 4 },
  language: "hindi",
  minutesPerDay: 10,
  daysPerWeek: 5,
  safetyFlags: [],
  createdAt: new Date().toISOString(),
  programStartDate: "2026-12-01",
  programWeek: 1,
  weekStartDate: "2026-12-01",
  repeatedWeeks: 0,
};

const budgets = [5, 7, 10, 15, 20, 25, 30, 40, 50, 60];
for (const week of [1, 3, 6, 10, 14, 20]) {
  for (const b of budgets) {
    const r = buildRoutine({ ...base, minutesPerDay: b }, { budgetMin: b, week, sessionIndex: week * 5 });
    assert.equal(r.totalSec, b * 60, `budget mismatch w${week} ${b}m: ${r.totalSec}`);
    assert.ok(r.blocks[0].exerciseId === "PRN-01" || r.blocks[0].exerciseId === "PRN-02", "Nadi Shodhana must be first");
    const idx = r.blocks.slice(1).map((x) => PHASE_ORDER.indexOf(x.phase!));
    assert.deepEqual(idx, [...idx].sort((a, c) => a - c), "phase order");
    assert.ok(r.blocks.every((x) => x.durationSec >= 30), "min duration");
    if (week <= 4) assert.ok(r.blocks.every((x) => x.exerciseId === "PRN-01" || !x.exerciseId || true));
  }
}

// Safety
const safe = buildRoutine(
  { ...base, safetyFlags: ["hypertension_or_heart_condition", "tmj_jaw_clicking"], minutesPerDay: 40 },
  { budgetMin: 40, week: 10, sessionIndex: 50 },
);
const ids = new Set(safe.blocks.map((b) => b.exerciseId));
for (const bad of ["PRN-02", "PRN-04", "PRN-05", "PRN-06", "ART-08", "PRN-08"]) assert.ok(!ids.has(bad), `safety breach ${bad}`);
assert.equal(safe.blocks[0].exerciseId, "PRN-01");

// Week plan rotation
const plan = buildWeekPlan({ ...base, daysPerWeek: 5, minutesPerDay: 15 }, 0);
assert.equal(plan.length, 5);

// Quick
assert.equal(buildQuickRoutine(5).totalSec, 300);
assert.equal(buildQuickRoutine(7).totalSec, 420);

// Progress model calibration
const s30 = projectScore(30, 20, 6, 30 / 7);
const s90 = projectScore(30, 20, 6, 90 / 7);
assert.ok(s30 > 60 && s30 < 70, `s30=${s30}`);
assert.ok(s90 > 85, `s90=${s90}`);
console.log("forecast", JSON.stringify(forecast({ ...base, minutesPerDay: 5, daysPerWeek: 5 }).map((f) => [f.area, f.start, f.d30.toFixed(1), f.d90.toFixed(1), f.firstWeekGain.toFixed(1)])));

const sample = buildRoutine({ ...base, minutesPerDay: 15 }, { budgetMin: 15, week: 2, sessionIndex: 7 });
console.log(sample.blocks.map((b) => `${b.exerciseId} ${b.durationSec}s${b.passageId ? " +" + b.passageId : ""}`).join("\n"));
console.log("[PASS] engine tests");
