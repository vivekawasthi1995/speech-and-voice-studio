export type VisualKind =
  | "nadi_shodhana"
  | "diaphragmatic_breath"
  | "bhramari_hum"
  | "yawn_sigh_jaw"
  | "straw_sovt"
  | "pitch_siren"
  | "articulation_mouth"
  | "projection_beam";

export interface AudioGuide {
  src: string;
  label: string;
}

const VISUAL_MAP: Record<string, VisualKind> = {
  "PRN-01": "nadi_shodhana",
  "PRN-02": "nadi_shodhana",
  "PRN-03": "bhramari_hum",
  "PRN-04": "diaphragmatic_breath",
  "PRN-05": "diaphragmatic_breath",
  "PRN-06": "diaphragmatic_breath",
  "PRN-07": "diaphragmatic_breath",
  "PRN-08": "yawn_sigh_jaw",
  "PRN-09": "diaphragmatic_breath",
  "PRN-10": "yawn_sigh_jaw",
  "PRN-11": "diaphragmatic_breath",
  "PIT-01": "pitch_siren",
  "PIT-02": "pitch_siren",
  "PIT-03": "pitch_siren",
  "PIT-04": "pitch_siren",
  "PIT-05": "yawn_sigh_jaw",
  "PIT-06": "pitch_siren",
  "PIT-07": "straw_sovt",
  "PIT-08": "pitch_siren",
  "RES-01": "bhramari_hum",
  "RES-02": "bhramari_hum",
  "RES-03": "bhramari_hum",
  "RES-04": "bhramari_hum",
  "RES-05": "bhramari_hum",
  "RES-06": "yawn_sigh_jaw",
  "RES-07": "bhramari_hum",
  "RES-08": "bhramari_hum",
  "RES-09": "pitch_siren",
  "ART-01": "articulation_mouth",
  "ART-02": "articulation_mouth",
  "ART-03": "articulation_mouth",
  "ART-04": "articulation_mouth",
  "ART-05": "articulation_mouth",
  "ART-06": "articulation_mouth",
  "ART-07": "articulation_mouth",
  "ART-08": "articulation_mouth",
  "ART-09": "articulation_mouth",
  "ART-10": "articulation_mouth",
  "BRTH-01": "diaphragmatic_breath",
  "BRTH-05": "diaphragmatic_breath",
  "BRTH-06": "diaphragmatic_breath",
  "BRTH-07": "diaphragmatic_breath",
  "STM-01": "straw_sovt",
  "STM-02": "straw_sovt",
  "STM-03": "straw_sovt",
  "STM-04": "pitch_siren",
  "STM-05": "projection_beam",
  "STM-06": "projection_beam",
  "STM-07": "projection_beam",
  "STM-08": "projection_beam",
  "PRO-08": "straw_sovt",
  "REL-01": "diaphragmatic_breath",
  "REL-02": "yawn_sigh_jaw",
  "REL-03": "yawn_sigh_jaw",
  "REL-04": "yawn_sigh_jaw",
  "REL-05": "bhramari_hum",
  "CLD-01": "straw_sovt",
  "CLD-02": "pitch_siren",
};

const AUDIO_MAP: Record<string, AudioGuide> = {
  "PRN-01": { src: "/audio/breath-chime-4-0-8.mp3", label: "4-0-8 breath chime guide" },
  "PRN-02": { src: "/audio/breath-chime-4-0-8.mp3", label: "Breath cadence chime" },
  "PRN-03": { src: "/audio/omkar-aum-resonance.mp3", label: "Low humming resonance guide" },
  "PRN-07": { src: "/audio/breath-chime-4-0-8.mp3", label: "Slow wave breath chime" },
  "PIT-01": { src: "/audio/kharaj-tanpura-drone.mp3", label: "Kharaj Sa-Pa tanpura drone" },
  "PIT-02": { src: "/audio/meend-descending.mp3", label: "Meend descending glide (Pa → Sa)" },
  "PIT-06": { src: "/audio/um-hum-pitch-reset.mp3", label: "Natural 'Um-Hum' pitch reset cue" },
  "PIT-07": { src: "/audio/pitch-glide-hills.mp3", label: "Rolling pitch glide hills" },
  "PIT-08": { src: "/audio/five-note-descending.mp3", label: "Descending 5-note Mum scale" },
  "RES-01": { src: "/audio/omkar-aum-resonance.mp3", label: "Omkar A-U-M resonance tone" },
  "RES-02": { src: "/audio/kharaj-tanpura-drone.mp3", label: "Chest Sa drone reference" },
  "RES-03": { src: "/audio/aakar-sustain-guide.mp3", label: "Steady Sa vowel reference" },
  "RES-07": { src: "/audio/omkar-aum-resonance.mp3", label: "Hum-to-MAHH chest reference" },
  "BRTH-01": { src: "/audio/aakar-sustain-guide.mp3", label: "14s Aakar steady Sa sustain" },
  "STM-01": { src: "/audio/straw-bubble-flow.mp3", label: "Straw-in-water steady bubble guide" },
  "STM-02": { src: "/audio/pitch-glide-hills.mp3", label: "Straw pitch glide hills" },
  "STM-04": { src: "/audio/lip-trill-siren.mp3", label: "Lip-trill siren flutter guide" },
  "CLD-01": { src: "/audio/straw-bubble-flow.mp3", label: "Gentle straw cooldown cue" },
  "CLD-02": { src: "/audio/lip-trill-siren.mp3", label: "Soft descending lip-trill cue" },
};

export function visualForExercise(id: string | null | undefined, phase?: string): VisualKind | null {
  if (id && VISUAL_MAP[id]) return VISUAL_MAP[id];
  if (phase === "1_release") return "yawn_sigh_jaw";
  if (phase === "2_breath") return "diaphragmatic_breath";
  if (phase === "3_resonance_sovt") return "bhramari_hum";
  if (phase === "4_pitch_range") return "pitch_siren";
  if (phase === "5_articulation") return "articulation_mouth";
  return null;
}

export function audioGuideForExercise(id: string | null | undefined): AudioGuide | null {
  if (!id) return null;
  return AUDIO_MAP[id] ?? null;
}
