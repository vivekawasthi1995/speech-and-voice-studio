export type Phase =
  | "1_release"
  | "2_breath"
  | "3_resonance_sovt"
  | "4_pitch_range"
  | "5_articulation"
  | "6_applied_text"
  | "7_cooldown";

export type Difficulty = "Beginner" | "Intermediate" | "Advanced";
export type LanguagePriority = "Hindi (P0)" | "English (P1)" | "Both (P0/P1)";

export interface Exercise {
  id: string;
  name: string;
  hindi_name: string;
  language_priority: LanguagePriority;
  primary_bottleneck: string;
  secondary_bottlenecks: string[];
  category: string;
  routine_phase: Phase;
  target_professions: string[];
  difficulty: Difficulty;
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

export interface SafetyRule {
  flag: string;
  block_ids: string[];
  swap_to: string[];
}

export interface PassageVariation {
  tone: string;
  cue: string;
  formatted_devanagari?: string;
  formatted_romanized?: string;
  formatted_english?: string;
}

export interface Passage {
  passage_id: string;
  language: "Hindi (P0)" | "English (P1)";
  target_exercise_ids: string[];
  skill_focus: string;
  difficulty: Difficulty;
  duration_sec: number;
  delivery_cue: string;
  text_devanagari?: string;
  text_romanized?: string;
  text_english?: string;
  operative_words?: string[];
  base_sentence_devanagari?: string;
  base_sentence_romanized?: string;
  base_sentence_english?: string;
  variations?: PassageVariation[];
}

/** User-facing focus areas (mapped onto engine bottlenecks). */
export type FocusArea = "clarity" | "deep" | "pitch" | "breath" | "expression" | "stamina";

export type Language = "hindi" | "english" | "both";

export type ProfessionKey =
  | "actor"
  | "stage_actor"
  | "screen_actor"
  | "voiceover"
  | "podcaster"
  | "speaker"
  | "teacher"
  | "student"
  | "other";

export type GoalKey = "audition" | "stage" | "talks" | "content" | "confidence";

export type SafetyFlag =
  | "hypertension_or_heart_condition"
  | "pregnancy_hernia_glaucoma_epilepsy"
  | "asthma_copd_or_cold_air"
  | "tmj_jaw_clicking"
  | "cervical_arthritis_or_vertigo"
  | "acute_hoarseness_or_vocal_fatigue";

export interface Profile {
  profession: ProfessionKey;
  goal: GoalKey;
  focusAreas: FocusArea[];
  ratings: Partial<Record<FocusArea, number>>; // 1..10 self ratings
  language: Language;
  minutesPerDay: number;
  daysPerWeek: number;
  safetyFlags: SafetyFlag[];
  createdAt: string; // ISO
  programStartDate: string; // ISO date (yyyy-mm-dd)
  programWeek: number; // 1..13 course, 14+ maintenance
  weekStartDate: string; // ISO date of current program-week start
  repeatedWeeks: number;
}

export type RoutineKind = "program" | "quick" | "custom";

export interface PacerStep {
  label: string;
  sec: number;
  kind: "in" | "hold" | "out" | "voice" | "rest";
}

export interface RoutineBlock {
  key: string;
  exerciseId: string | null; // null for free-form custom items
  title: string;
  subtitle?: string;
  phase?: Phase;
  durationSec: number;
  passageId?: string | null;
  pacer?: PacerStep[] | null;
  note?: string;
  vocabIds?: string[];
  /** Optional backend-hydrated drill & passage details (keeps full 71-exercise bank off the client bundle). */
  exercise?: Exercise | null;
  passage?: Passage | null;
}

export interface Routine {
  kind: RoutineKind;
  refId: string; // e.g. "program:w3:d2", "quick:7", custom routine id
  title: string;
  totalSec: number;
  blocks: RoutineBlock[];
  meta?: Record<string, unknown>;
}

export interface SessionLog {
  id: string;
  startedAt: string; // ISO
  endedAt: string; // ISO
  durationSec: number; // practised seconds
  kind: RoutineKind;
  refId: string;
  title: string;
  programWeek: number | null;
  exerciseIds: string[];
  completed: boolean;
  fatigue?: number; // 0..10 post-session throat fatigue
}

export interface CustomRoutineItem {
  key: string;
  exerciseId: string | null;
  title: string;
  durationSec: number;
  note?: string;
  vocabIds?: string[];
}

export interface CustomRoutine {
  id: string;
  name: string;
  items: CustomRoutineItem[];
  createdAt: string;
  updatedAt: string;
}

export type VocabKind = "word" | "twister" | "passage";

export interface VocabItem {
  id: string;
  kind: VocabKind;
  language: "hindi" | "english";
  text: string;
  notes?: string;
  practiceCount: number;
  createdAt: string;
}

export interface Checkpoint {
  week: number;
  date: string;
  ratings: Partial<Record<FocusArea, number>>;
}
