import type { AcousticMetrics } from "./dsp";
import { ENV } from "./site";

export interface WordScore {
  word: string;
  start_sec: number;
  end_sec: number;
  score: number;
  status: "good" | "borderline" | "mispronounced";
  expected_ipa: string;
  heard_ipa: string;
  tip: string | null;
}

export interface AnalysisReport {
  language: "hindi" | "english" | "both";
  overall_score: number | null;
  flagged_count: number;
  words: WordScore[];
  acoustics: AcousticMetrics;
  engine: string;
  mode: "live" | "mock" | "acoustics-only";
  notice?: string;
}

/** Strip passage markdown (**bold**, *italic cues*, /, //, danda) to get speakable words. */
export function cleanReferenceWords(text: string): string[] {
  const noBold = text.replace(/\*\*([^*]+)\*\*/g, "$1");
  const noCues = noBold.replace(/\*[^*]+\*/g, " ");
  const noPauses = noCues.replace(/\/\/|\/|।|॥/g, " ");
  const matches = noPauses.match(/[A-Za-z0-9'\u0900-\u0963\u0966-\u097F]+/g) ?? [];
  return matches.filter((w) => w.replace(/'/g, "").length > 0);
}

/** Build a deterministic local demo report when no remote analyzer URL is configured and mock mode is on. */
function buildMockPronunciation(
  text: string,
  language: "hindi" | "english" | "both",
  acoustics: AcousticMetrics,
): AnalysisReport {
  const words = cleanReferenceWords(text);
  const totalDur = Math.max(2, acoustics.duration_sec || words.length * 0.45);
  const step = totalDur / Math.max(1, words.length);

  const scored: WordScore[] = words.map((w, i) => {
    const start = Math.round(i * step * 100) / 100;
    const end = Math.round(Math.min(totalDur, (i + 1) * step) * 100) / 100;

    // Highlight realistic Hindi phonology contrasts or challenging English consonant clusters
    if (/[क़ख़ग़ज़फ़]/.test(w) || w.includes("़")) {
      return {
        word: w,
        start_sec: start,
        end_sec: end,
        score: 52,
        status: "mispronounced",
        expected_ipa: "f/z/q",
        heard_ipa: "pʰ/dʒ/k",
        tip: "Nuqta contrast (क़/ज़/फ़): soften the stop into a clean fricative or deeper uvular release.",
      };
    }
    if (/[शष]/.test(w) && i % 2 === 1) {
      return {
        word: w,
        start_sec: start,
        end_sec: end,
        score: 64,
        status: "borderline",
        expected_ipa: "ʃ/ʂ",
        heard_ipa: "s",
        tip: "Sibilant swap (श/ष → स): lift the tongue blade slightly back for a crisp 'sh'.",
      };
    }
    if (language === "english" && w.length >= 7 && i % 4 === 2) {
      return {
        word: w,
        start_sec: start,
        end_sec: end,
        score: 55,
        status: "mispronounced",
        expected_ipa: w.toLowerCase(),
        heard_ipa: `${w.slice(0, -1).toLowerCase()}-`,
        tip: "Ending consonant sounded soft or dropped — release the final sound cleanly.",
      };
    }
    return {
      word: w,
      start_sec: start,
      end_sec: end,
      score: 88 + (i % 10),
      status: "good",
      expected_ipa: "",
      heard_ipa: "",
      tip: null,
    };
  });

  const overall = scored.length ? Math.round(scored.reduce((a, r) => a + r.score, 0) / scored.length) : 0;
  return {
    language,
    overall_score: overall,
    flagged_count: scored.filter((w) => w.status === "mispronounced").length,
    words: scored,
    acoustics,
    engine: `mock-allosaurus+${acoustics.acoustics_engine}`,
    mode: "mock",
    notice:
      "Acoustic voice metrics above were computed live from your audio in the browser. Word pronunciation scores are simulated (Demo Mode) — deploy analyzer/ on free Hugging Face Spaces or Modal and set VITE_ANALYZER_URL for live Allosaurus + eSpeak-ng scoring.",
  };
}

export async function analyzeSpeech(params: {
  audioBlob: Blob;
  filename: string;
  text: string;
  language: "hindi" | "english" | "both";
  localAcoustics: AcousticMetrics;
}): Promise<AnalysisReport> {
  const baseUrl = ENV.analyzerUrl?.trim().replace(/\/$/, "");

  if (baseUrl) {
    const fd = new FormData();
    fd.append("audio", params.audioBlob, params.filename);
    fd.append("text", params.text);
    fd.append("language", params.language);

    const res = await fetch(`${baseUrl}/analyze`, { method: "POST", body: fd });
    if (!res.ok) {
      let detail = `Analyzer returned HTTP ${res.status}`;
      try {
        const j = (await res.json()) as { detail?: string };
        if (j.detail) detail = j.detail;
      } catch {
        // ignore
      }
      throw new Error(detail);
    }
    const data = (await res.json()) as Omit<AnalysisReport, "mode">;
    return { ...data, mode: "live" };
  }

  if (ENV.mockThirdParty) {
    return buildMockPronunciation(params.text, params.language, params.localAcoustics);
  }

  return {
    language: params.language,
    overall_score: null,
    flagged_count: 0,
    words: [],
    acoustics: params.localAcoustics,
    engine: params.localAcoustics.acoustics_engine,
    mode: "acoustics-only",
    notice:
      "Acoustic metrics ran 100% locally in your browser. To enable word-level pronunciation error detection, deploy analyzer/ (free on Hugging Face Spaces) and set VITE_ANALYZER_URL.",
  };
}
