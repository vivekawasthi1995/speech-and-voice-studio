import type { FocusArea, GoalKey, ProfessionKey, SafetyFlag } from "./types";

export const BOTTLENECKS = [
  "Pitch Control / Lowering Pitch",
  "Deep Bass & Resonance",
  "Word Clarity & Articulation",
  "Sentence Emphasis & Prosody",
  "Breath Support & Long Sentences",
  "Vocal Stamina (30-60 min)",
  "Tension Release & Warm-up",
  "Vocal Cooldown & Recovery",
] as const;
export type Bottleneck = (typeof BOTTLENECKS)[number];

export const FOCUS_AREAS: {
  key: FocusArea;
  label: string;
  hindi: string;
  blurb: string;
  bottleneck: Bottleneck;
  ratingPrompt: string;
}[] = [
  {
    key: "clarity",
    label: "Clear speech",
    hindi: "स्पष्ट उच्चारण",
    blurb: "Words get mumbled, swallowed or slurred when I speak fast",
    bottleneck: "Word Clarity & Articulation",
    ratingPrompt: "How clearly can you speak a long sentence at your fast natural pace?",
  },
  {
    key: "deep",
    label: "Deep, rich voice",
    hindi: "गहरी, भारी आवाज़",
    blurb: "My voice sounds thin, nasal or lacks bass and warmth",
    bottleneck: "Deep Bass & Resonance",
    ratingPrompt: "How full, resonant and warm does your voice sound today?",
  },
  {
    key: "pitch",
    label: "Pitch control",
    hindi: "सुर नियंत्रण",
    blurb: "My pitch is too high, shaky or jumps when I'm nervous",
    bottleneck: "Pitch Control / Lowering Pitch",
    ratingPrompt: "How steady and comfortable is your speaking pitch under pressure?",
  },
  {
    key: "breath",
    label: "Breath & long sentences",
    hindi: "साँस और लंबे वाक्य",
    blurb: "I run out of breath or my voice fades at the end of sentences",
    bottleneck: "Breath Support & Long Sentences",
    ratingPrompt: "How easily can you finish a long sentence in one breath, strong till the last word?",
  },
  {
    key: "expression",
    label: "Expression & emphasis",
    hindi: "भाव और बलाघात",
    blurb: "I sound flat/monotone; can't stress the right words or change tone",
    bottleneck: "Sentence Emphasis & Prosody",
    ratingPrompt: "How well can you change meaning and emotion just by stress, pause and tone?",
  },
  {
    key: "stamina",
    label: "Vocal stamina",
    hindi: "आवाज़ की सहनशक्ति",
    blurb: "My voice tires, cracks or gets hoarse after 20–30 minutes",
    bottleneck: "Vocal Stamina (30-60 min)",
    ratingPrompt: "How fresh does your voice stay after 30–60 minutes of speaking?",
  },
];

export const FOCUS_BY_KEY = Object.fromEntries(FOCUS_AREAS.map((f) => [f.key, f])) as Record<
  FocusArea,
  (typeof FOCUS_AREAS)[number]
>;

export const PROFESSIONS: {
  key: ProfessionKey;
  label: string;
  emoji: string;
  tags: string[]; // matches exercise.target_professions
}[] = [
  {
    key: "actor",
    label: "Actor (Stage & Screen)",
    emoji: "🎭",
    tags: ["Stage Actor", "Screen Actor", "Solo Performer", "Storyteller"],
  },
  { key: "voiceover", label: "Voice-over / Dubbing artist", emoji: "🎙️", tags: ["Voiceover"] },
  {
    key: "podcaster",
    label: "Podcaster / RJ / Anchor",
    emoji: "📻",
    tags: ["Podcaster / RJ", "News Anchor / RJ", "Broadcaster / RJ"],
  },
  {
    key: "speaker",
    label: "Speaker / Corporate professional",
    emoji: "💼",
    tags: ["Conference Speaker", "Executive / Keynote", "Motivational Speaker", "Debater"],
  },
  {
    key: "teacher",
    label: "Teacher / Trainer / Lawyer",
    emoji: "🧑‍🏫",
    tags: ["Teacher", "Trainer / Lecturer", "Lawyer", "Lawyer / Academic", "Conference Speaker"],
  },
  { key: "student", label: "Student / Interview prep", emoji: "🎓", tags: ["Conference Speaker", "Debater"] },
  { key: "other", label: "Content creator / Other", emoji: "✨", tags: ["Podcaster / RJ", "Conference Speaker"] },
];

const ACTOR_PROF = PROFESSIONS[0];
export const PROFESSION_BY_KEY: Record<ProfessionKey, (typeof PROFESSIONS)[number]> = {
  ...(Object.fromEntries(PROFESSIONS.map((p) => [p.key, p])) as Record<ProfessionKey, (typeof PROFESSIONS)[number]>),
  // Backwards compatibility for profiles saved before stage_actor & screen_actor merged
  stage_actor: ACTOR_PROF,
  screen_actor: ACTOR_PROF,
};

export const GOALS: { key: GoalKey; label: string; emoji: string }[] = [
  { key: "audition", label: "Auditions, roles & live stage", emoji: "🎭" },
  { key: "talks", label: "Talks, meetings & presentations", emoji: "🎤" },
  { key: "content", label: "Podcast, YouTube & voice-over", emoji: "🎧" },
  { key: "confidence", label: "Confidence in everyday speaking", emoji: "💬" },
];

export const SAFETY_FLAGS: { key: SafetyFlag; label: string }[] = [
  { key: "hypertension_or_heart_condition", label: "High blood pressure / heart condition" },
  { key: "pregnancy_hernia_glaucoma_epilepsy", label: "Pregnancy, hernia, glaucoma or epilepsy" },
  { key: "asthma_copd_or_cold_air", label: "Asthma / COPD / sensitive to cold air" },
  { key: "tmj_jaw_clicking", label: "Jaw pain or clicking (TMJ)" },
  { key: "cervical_arthritis_or_vertigo", label: "Neck arthritis / vertigo" },
  { key: "acute_hoarseness_or_vocal_fatigue", label: "Hoarse or tired voice right now" },
];

type Weights = Record<Bottleneck, number>;

const W = (
  pitch: number,
  deep: number,
  clarity: number,
  prosody: number,
  breath: number,
  stamina: number,
  tension: number,
  cooldown: number,
): Weights => ({
  "Pitch Control / Lowering Pitch": pitch,
  "Deep Bass & Resonance": deep,
  "Word Clarity & Articulation": clarity,
  "Sentence Emphasis & Prosody": prosody,
  "Breath Support & Long Sentences": breath,
  "Vocal Stamina (30-60 min)": stamina,
  "Tension Release & Warm-up": tension,
  "Vocal Cooldown & Recovery": cooldown,
});

/** Profession baseline load weights (ported from routine_engine.py). */
export const PROFESSION_WEIGHTS: Record<ProfessionKey, Weights> = {
  actor: W(0.8, 0.9, 0.9, 0.95, 0.85, 0.85, 0.8, 0.7),
  stage_actor: W(0.7, 0.9, 0.85, 0.85, 0.9, 1.0, 0.8, 0.8),
  screen_actor: W(0.85, 0.8, 0.9, 1.0, 0.7, 0.55, 0.75, 0.5),
  voiceover: W(0.85, 0.95, 1.0, 0.9, 0.8, 0.85, 0.7, 0.75),
  podcaster: W(0.8, 0.95, 0.95, 0.85, 0.75, 0.9, 0.65, 0.75),
  speaker: W(0.85, 0.8, 0.8, 0.9, 0.9, 1.0, 0.7, 0.85),
  teacher: W(0.75, 0.7, 0.85, 0.8, 0.9, 1.0, 0.75, 0.9),
  student: W(0.8, 0.7, 0.95, 0.85, 0.8, 0.5, 0.8, 0.5),
  other: W(0.8, 0.85, 0.9, 0.85, 0.75, 0.7, 0.7, 0.6),
};

export const PHASE_LABELS: Record<string, string> = {
  "1_release": "Release",
  "2_breath": "Breath",
  "3_resonance_sovt": "Resonance",
  "4_pitch_range": "Pitch",
  "5_articulation": "Articulation",
  "6_applied_text": "Applied text",
  "7_cooldown": "Cool-down",
};

export const COURSE_WEEKS = 13;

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

export const BUDGETS = [5, 10, 15, 20, 25, 30, 40, 50, 60] as const;

/** Free personalised program limits: 5–10 min/day for the first 2 weeks. */
export const FREE_PROGRAM_WEEKS = 2;
export const FREE_MAX_BUDGET_MIN = 10;
export const FREE_BUDGETS = [5, 10] as const;
