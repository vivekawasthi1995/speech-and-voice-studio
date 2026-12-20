import { pacerFor } from "./pacer";
import type { Exercise, Routine } from "./types";

/**
 * Tiny 4-drill offline fallback for the free 5-minute warm-up when the backend is unreachable.
 * The full 71-exercise bank and 10 passages live exclusively on the backend (Supabase Postgres + Edge Function).
 */
export const STARTER_DRILLS: Record<string, Exercise> = {
  "PRN-01": {
    id: "PRN-01",
    name: "Nadi Shodhana (Alternate-Nostril Breathing)",
    hindi_name: "नाड़ी शोधन प्राणायाम",
    language_priority: "Both (P0/P1)",
    primary_bottleneck: "Tension Release & Warm-up",
    secondary_bottlenecks: ["Breath Support & Long Sentences"],
    category: "Pranayama",
    routine_phase: "2_breath",
    target_professions: ["All"],
    difficulty: "Beginner",
    min_duration_sec: 60,
    recommended_duration_min: 2,
    instructions:
      "Sit tall with relaxed shoulders. Close your right nostril gently with your thumb and inhale slowly through the left nostril into your belly. Close left nostril with ring finger, release right, and exhale slowly. Inhale right, switch, exhale left to complete one round.",
    exact_drill_text_or_ratios: "4s inhale · 0s hold · 4s exhale (progressing to 4-0-8)",
    mechanism: "Balances autonomic nervous tone, lowers shoulder/neck tension, and establishes smooth diaphragmatic airflow before phonation.",
    common_mistakes_and_safety: "Never force breath holds or lift your shoulders. Keep nostrils lightly touched, never pinched hard.",
    contraindications: [],
    safe_swap_id: null,
    diagnostic_links: [],
    source_name: "Pranayama & Vocal Relaxation Protocol",
    source_url: "",
  },
  "REL-04": {
    id: "REL-04",
    name: "Yawn-Sigh Laryngeal Release",
    hindi_name: "जम्हाई-आह विश्राम",
    language_priority: "Both (P0/P1)",
    primary_bottleneck: "Tension Release & Warm-up",
    secondary_bottlenecks: ["Deep Bass & Resonance"],
    category: "Release",
    routine_phase: "1_release",
    target_professions: ["All"],
    difficulty: "Beginner",
    min_duration_sec: 45,
    recommended_duration_min: 1,
    instructions:
      "Trigger the gentle beginning of a closed-mouth yawn to let your soft palate lift and larynx drop naturally. Release on a soft, unforced voiced sigh ('haaaah') downward through your comfortable mid-to-low range.",
    exact_drill_text_or_ratios: "6–8 gentle yawn-sighs, zero throat push",
    mechanism: "Widens the pharynx and lowers elevated laryngeal tension so lower harmonics resonate effortlessly.",
    common_mistakes_and_safety: "Do not over-stretch your jaw if you have TMJ clicking; keep the jaw drop small and relaxed.",
    contraindications: ["tmj_jaw_clicking"],
    safe_swap_id: null,
    diagnostic_links: [],
    source_name: "Clinical Voice Therapy (Boone)",
    source_url: "",
  },
  "PRN-03": {
    id: "PRN-03",
    name: "Bhramari (Humming Bee Resonance)",
    hindi_name: "भ्रामरी प्राणायाम",
    language_priority: "Both (P0/P1)",
    primary_bottleneck: "Deep Bass & Resonance",
    secondary_bottlenecks: ["Tension Release & Warm-up"],
    category: "Pranayama",
    routine_phase: "3_resonance_sovt",
    target_professions: ["All"],
    difficulty: "Beginner",
    min_duration_sec: 60,
    recommended_duration_min: 2,
    instructions:
      "Inhale calmly through your nose. With lips softly closed and teeth slightly apart, exhale on a steady, resonant low hum ('mmmmm…'), feeling gentle buzz across your lips, nose bridge, and upper chest.",
    exact_drill_text_or_ratios: "5–8 steady hums · 4s inhale, 8–10s hum",
    mechanism: "Semi-occluded vocal tract (SOVT) back-pressure reduces vocal-fold collision force while amplifying chest and facial mask resonance.",
    common_mistakes_and_safety: "Never clench your teeth or push louder; keep the hum easy and ticklish at the lips.",
    contraindications: [],
    safe_swap_id: null,
    diagnostic_links: [],
    source_name: "Pranayama & SOVT Acoustics",
    source_url: "",
  },
  "CLD-02": {
    id: "CLD-02",
    name: "Gentle Lip-Trill Glide",
    hindi_name: "कोमल होंठ कंपन",
    language_priority: "Both (P0/P1)",
    primary_bottleneck: "Vocal Cooldown & Recovery",
    secondary_bottlenecks: ["Pitch Control / Lowering Pitch"],
    category: "SOVT",
    routine_phase: "7_cooldown",
    target_professions: ["All"],
    difficulty: "Beginner",
    min_duration_sec: 45,
    recommended_duration_min: 1,
    instructions:
      "Keep lips loose (lightly place fingertips at cheeks if needed) and blow steady air to flutter your lips ('brrrr…') while gliding gently up and down a small comfortable 5-note hill.",
    exact_drill_text_or_ratios: "Gentle 5-note up-and-down glides on steady breath",
    mechanism: "Balances subglottic air pressure with vocal fold vibration, warming up or cooling down the voice safely.",
    common_mistakes_and_safety: "If lip trill stalls, use a soft 'vvv' or 'mmm' glide instead — never blow violently.",
    contraindications: [],
    safe_swap_id: null,
    diagnostic_links: [],
    source_name: "SOVT Voice Science (Titze)",
    source_url: "",
  },
};

export function buildOfflineQuickRoutine(minutes: 5 | 7 = 5): Routine {
  const nadiSec = minutes === 7 ? 105 : 75;
  const relSec = minutes === 7 ? 75 : 60;
  const humSec = minutes === 7 ? 120 : 90;
  const trillSec = minutes === 7 ? 120 : 75;
  const blocks = [
    {
      key: "PRN-01-0",
      exerciseId: "PRN-01",
      title: STARTER_DRILLS["PRN-01"].name,
      subtitle: STARTER_DRILLS["PRN-01"].hindi_name,
      phase: STARTER_DRILLS["PRN-01"].routine_phase,
      durationSec: nadiSec,
      pacer: pacerFor("PRN-01", { nadiRatio: [4, 0, 4], aakarTargetSec: [12, 16] }),
      note: "Ratio: 4-0-4 (inhale-hold-exhale)",
      exercise: STARTER_DRILLS["PRN-01"],
      passage: null,
    },
    {
      key: "REL-04-1",
      exerciseId: "REL-04",
      title: STARTER_DRILLS["REL-04"].name,
      subtitle: STARTER_DRILLS["REL-04"].hindi_name,
      phase: STARTER_DRILLS["REL-04"].routine_phase,
      durationSec: relSec,
      pacer: null,
      exercise: STARTER_DRILLS["REL-04"],
      passage: null,
    },
    {
      key: "PRN-03-2",
      exerciseId: "PRN-03",
      title: STARTER_DRILLS["PRN-03"].name,
      subtitle: STARTER_DRILLS["PRN-03"].hindi_name,
      phase: STARTER_DRILLS["PRN-03"].routine_phase,
      durationSec: humSec,
      pacer: pacerFor("PRN-03", { nadiRatio: [4, 0, 4], aakarTargetSec: [12, 16] }),
      exercise: STARTER_DRILLS["PRN-03"],
      passage: null,
    },
    {
      key: "CLD-02-3",
      exerciseId: "CLD-02",
      title: STARTER_DRILLS["CLD-02"].name,
      subtitle: STARTER_DRILLS["CLD-02"].hindi_name,
      phase: STARTER_DRILLS["CLD-02"].routine_phase,
      durationSec: trillSec,
      pacer: null,
      exercise: STARTER_DRILLS["CLD-02"],
      passage: null,
    },
  ];
  return {
    kind: "quick",
    refId: `quick:${minutes}`,
    title: `${minutes}-minute Quick Warm-up`,
    totalSec: blocks.reduce((a, b) => a + b.durationSec, 0),
    blocks,
    meta: { nadiRatio: [4, 0, 4], aakarTargetSec: [12, 16], twisterTempo: "Slow & crisp" },
  };
}

/** Public diagnostic reading prompts for /voice-check (does NOT bundle the proprietary 10-passage bank). */
export const VOICE_CHECK_PRESETS: { id: string; label: string; language: "hindi" | "english"; text: string }[] = [
  {
    id: "D1",
    label: "Hindi Clarity Diagnostic (Nuqta, श-ष-स, Retroflex)",
    language: "hindi",
    text: "शहर की खामोश शाम में फ़ैज़ ने ज़िंदगी के फ़ैसले पर ख़ास ध्यान दिया। सड़क पर भीड़-भाड़ और वर्षा के बावजूद, उसका स्पष्ट उच्चारण और ठोस आत्मविश्वास हर श्रोता तक पहुँचा।",
  },
  {
    id: "EN-D1",
    label: "English Clarity & Projection Check",
    language: "english",
    text: "Crisp consonants and steady diaphragmatic breath carry every thought cleanly to the back of the room. Slow down on important ideas, pause deliberately, and finish each final word with calm authority.",
  },
];
