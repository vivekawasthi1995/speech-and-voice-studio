import bank from "~/data/exercises.json";
import passagesBank from "~/data/passages.json";
import type { Exercise, Passage, SafetyRule } from "./types";

export const EXERCISES = (bank as unknown as { exercises: Exercise[] }).exercises;
export const SAFETY_RULES = (bank as unknown as { safety_screener_rules: SafetyRule[] }).safety_screener_rules;
export const PASSAGES = (passagesBank as unknown as { passages: Passage[] }).passages;

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
export const PASSAGE_BY_ID: Record<string, Passage> = Object.fromEntries(PASSAGES.map((p) => [p.passage_id, p]));
