/**
 * Node-only exercise & passage loader used strictly by backend tests (`scripts/test-engine.ts`
 * and `tests/integration/engine-and-store.test.ts`). Never imported by browser routes.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Exercise, Passage, SafetyRule } from "./types";

const repoRoot = resolve(import.meta.dirname, "../../..");
const bank = JSON.parse(readFileSync(resolve(repoRoot, "voice_speech_exercise_bank.json"), "utf8")) as {
  exercises: Exercise[];
  safety_screener_rules: SafetyRule[];
};
const passagesBank = JSON.parse(readFileSync(resolve(repoRoot, "practice_passages_bank.json"), "utf8")) as {
  passages: Passage[];
};

export const EXERCISES = bank.exercises;
export const SAFETY_RULES = bank.safety_screener_rules;
export const PASSAGES = passagesBank.passages;

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
export const PASSAGE_BY_ID: Record<string, Passage> = Object.fromEntries(PASSAGES.map((p) => [p.passage_id, p]));
