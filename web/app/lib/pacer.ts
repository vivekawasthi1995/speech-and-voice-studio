import type { PacerStep } from "./types";

interface PacerCtx {
  nadiRatio: [number, number, number];
  aakarTargetSec: [number, number];
}

const step = (label: string, sec: number, kind: PacerStep["kind"]): PacerStep => ({ label, sec, kind });

/**
 * Breath / phonation pacer cycles for timed drills. One cycle repeats until the drill timer ends.
 * Values come from `exact_drill_text_or_ratios` in the exercise bank.
 */
export function pacerFor(id: string, ctx: PacerCtx): PacerStep[] | null {
  const [i, h, e] = ctx.nadiRatio;
  switch (id) {
    case "PRN-01":
    case "PRN-02": {
      const cycle: PacerStep[] = [step("Inhale · left nostril", i, "in")];
      if (h) cycle.push(step("Hold", h, "hold"));
      cycle.push(step("Exhale · right nostril", e, "out"));
      cycle.push(step("Inhale · right nostril", i, "in"));
      if (h) cycle.push(step("Hold", h, "hold"));
      cycle.push(step("Exhale · left nostril", e, "out"));
      return cycle;
    }
    case "PRN-03":
      return [step("Inhale through nose", 4, "in"), step("Hummm… (bee sound)", 8, "voice")];
    case "PRN-04":
      return [step("Inhale · ocean breath", 4, "in"), step("Exhale slowly", 6, "out")];
    case "PRN-06":
      return [step("Inhale", 4, "in"), step("Hold", 2, "hold"), step("Exhale", 4, "out"), step("Rest", 2, "rest")];
    case "PRN-07":
      return [step("Inhale · belly → ribs → chest", 5, "in"), step("Exhale · chest → ribs → belly", 7, "out")];
    case "PRN-09":
      return [step("Sip air through mouth", 4, "in"), step("Exhale through nose", 6, "out")];
    case "PRN-10":
      return [step("Turn head · inhale", 6, "in"), step("Hum & exhale", 6, "voice")];
    case "PRN-11":
      return [step("Inhale", 4, "in"), step("Metered exhale", 8, "out")];
    case "REL-04":
      return [step("Yawn · inhale", 3, "in"), step("Descending sigh", 5, "out")];
    case "REL-05":
      return [step("Inhale through nose", 4, "in"), step("Soft low म्म्म्…", 7, "voice"), step("Relax jaw", 2, "rest")];
    case "BRTH-01":
      return [
        step("Inhale low & wide", 4, "in"),
        step(`Steady आआआ… (aim ${ctx.aakarTargetSec[0]}–${ctx.aakarTargetSec[1]}s)`, ctx.aakarTargetSec[0], "voice"),
        step("Silent reset", 3, "rest"),
      ];
    case "BRTH-05":
      return [step("Inhale · ribs wide", 3, "in"), step("Speak / count 1–10, ribs buoyed", 8, "voice")];
    case "BRTH-07":
      return [step("Inhale", 3, "in"), step("Exhale", 5, "out")];
    case "RES-01":
      return [
        step("Inhale", 3, "in"),
        step("अ (A)", 2, "voice"),
        step("उ (U)", 2, "voice"),
        step("म् (M)", 4, "voice"),
      ];
    case "RES-07":
      return [step("Inhale", 3, "in"), step("Mmm — MAHH — Mmm", 5, "voice")];
    case "CLD-01":
      return [step("Silent blow", 2, "out"), step("Soft voice", 2, "voice"), step("Silent", 2, "rest")];
    default:
      return null;
  }
}

export const PACER_IDS = [
  "PRN-01", "PRN-02", "PRN-03", "PRN-04", "PRN-06", "PRN-07", "PRN-09", "PRN-10", "PRN-11",
  "REL-04", "REL-05", "BRTH-01", "BRTH-05", "BRTH-07", "RES-01", "RES-07", "CLD-01",
];
