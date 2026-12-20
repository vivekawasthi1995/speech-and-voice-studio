import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/voice-check";
import { IconCheck, IconMic, IconPlay, IconPlus } from "~/components/icons";
import { Section, Stat } from "~/components/ui";
import bank from "~/data/exercises.json";
import { analyzeSpeech, cleanReferenceWords, type AnalysisReport, type WordScore } from "~/lib/analyzer";
import { PASSAGES } from "~/lib/data";
import { fmtDuration } from "~/lib/dates";
import { analyzeAudioBlob, type AcousticMetrics } from "~/lib/dsp";
import { track } from "~/lib/monitoring";
import { ENV } from "~/lib/site";
import { useStore } from "~/lib/store";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Voice & Pronunciation Check | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

interface PresetPassage {
  id: string;
  label: string;
  language: "hindi" | "english";
  text: string;
}

const D1_DIAG = (bank as { baseline_diagnostics?: { test_id: string; name: string; prompt_text: string }[] }).baseline_diagnostics?.find(
  (d) => d.test_id === "D1",
);

const BUILTIN_PRESETS: PresetPassage[] = [
  ...(D1_DIAG
    ? [
        {
          id: "D1",
          label: "Hindi Clarity Diagnostic (D1 · Nuqta, श-ष-स, Retroflex)",
          language: "hindi" as const,
          text: D1_DIAG.prompt_text,
        },
      ]
    : []),
  ...PASSAGES.filter((p) => p.text_devanagari || p.text_english)
    .slice(0, 5)
    .map((p) => ({
      id: p.passage_id,
      label: `${p.language === "Hindi (P0)" ? "Hindi" : "English"} · ${p.skill_focus}`,
      language: (p.language === "Hindi (P0)" ? "hindi" : "english") as "hindi" | "english",
      text: p.text_devanagari ?? p.text_english ?? "",
    })),
];

export default function VoiceCheck() {
  const vocab = useStore((s) => s.vocab);
  const saveVocab = useStore((s) => s.saveVocab);

  const presets = useMemo<PresetPassage[]>(() => {
    const userItems: PresetPassage[] = vocab
      .filter((v) => v.kind === "passage" || v.kind === "twister")
      .map((v) => ({
        id: `vocab:${v.id}`,
        label: `My bank · ${v.text.slice(0, 38)}${v.text.length > 38 ? "…" : ""}`,
        language: v.language,
        text: v.text,
      }));
    return [...BUILTIN_PRESETS, ...userItems];
  }, [vocab]);

  const [selectedPreset, setSelectedPreset] = useState(presets[0]?.id ?? "custom");
  const [language, setLanguage] = useState<"hindi" | "english">(presets[0]?.language ?? "hindi");
  const [text, setText] = useState(presets[0]?.text ?? "");

  // Audio state
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioName, setAudioName] = useState("recording.webm");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [savedFlagged, setSavedFlagged] = useState(false);
  const [playingWordIdx, setPlayingWordIdx] = useState<number | null>(null);

  const mrRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const stopSliceRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (stopSliceRef.current) window.clearTimeout(stopSliceRef.current);
      if (mrRef.current && mrRef.current.state !== "inactive") {
        mrRef.current.stop();
        mrRef.current.stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [audioUrl]);

  const onPresetChange = (id: string) => {
    setSelectedPreset(id);
    const found = presets.find((p) => p.id === id);
    if (found) {
      setLanguage(found.language);
      setText(found.text);
    }
    setReport(null);
    setSavedFlagged(false);
  };

  const setClip = (blob: Blob, filename: string) => {
    setAudioBlob(blob);
    setAudioName(filename);
    setAudioUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(blob);
    });
    setReport(null);
    setSavedFlagged(false);
    setErr(null);
  };

  const toggleRecord = async () => {
    if (recording && mrRef.current) {
      mrRef.current.stop();
      setRecording(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErr("Live mic recording is not supported in this browser — upload a WAV/M4A/MP3 clip below instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        setClip(blob, "recording.webm");
        stream.getTracks().forEach((t) => t.stop());
      };
      mrRef.current = mr;
      mr.start();
      setRecording(true);
      setRecSec(0);
      timerRef.current = window.setInterval(() => {
        setRecSec((s) => {
          if (s + 1 >= 120) {
            mr.stop();
            setRecording(false);
            if (timerRef.current) window.clearInterval(timerRef.current);
            return 120;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErr("Microphone permission denied.");
    }
  };

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setErr("File is larger than 15 MB. Please upload a 1–2 minute clip.");
      return;
    }
    setClip(file, file.name);
  };

  const runAnalysis = async () => {
    if (!audioBlob || !text.trim()) return;
    setBusy(true);
    setErr(null);
    setStatusMsg("Measuring pitch, breath sustain & loudness locally…");
    try {
      const wordCount = cleanReferenceWords(text).length;
      let localAcoustics: AcousticMetrics;
      try {
        localAcoustics = await analyzeAudioBlob(audioBlob, wordCount);
      } catch {
        // Fallback when browser cannot decode synthetic/unsupported audio
        localAcoustics = {
          duration_sec: Math.max(1, recSec || 10),
          voiced_sec: Math.max(1, recSec || 8),
          pitch_median_hz: null,
          kharaj_floor_hz: null,
          pitch_delta_semitones: null,
          pitch_stability_st: null,
          longest_sustain_sec: 0,
          pause_count: 0,
          end_volume_drop_db: 0,
          estimated_wpm: null,
          acoustics_engine: "unavailable",
        };
      }

      if (ENV.analyzerUrl) {
        setStatusMsg("Checking word-by-word pronunciation (may take 15–30s if waking free-tier server)…");
      } else {
        setStatusMsg("Scoring pronunciation…");
      }

      const res = await analyzeSpeech({
        audioBlob,
        filename: audioName,
        text,
        language,
        localAcoustics,
      });
      setReport(res);
      track("voice_check_complete", {
        language,
        mode: res.mode,
        score: res.overall_score,
        flagged: res.flagged_count,
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      setStatusMsg(null);
    }
  };

  const playWordSlice = (w: WordScore, idx: number) => {
    const el = audioElRef.current;
    if (!el) return;
    if (stopSliceRef.current) window.clearTimeout(stopSliceRef.current);
    const start = Math.max(0, w.start_sec - 0.08);
    const durMs = Math.max(350, (w.end_sec - start + 0.12) * 1000);
    el.currentTime = start;
    el.play().catch(() => {});
    setPlayingWordIdx(idx);
    stopSliceRef.current = window.setTimeout(() => {
      el.pause();
      setPlayingWordIdx(null);
    }, durMs);
  };

  const flaggedWords = useMemo(
    () => (report?.words ?? []).filter((w) => w.status === "mispronounced" || w.status === "borderline"),
    [report],
  );

  const saveFlaggedToBank = () => {
    if (!flaggedWords.length) return;
    const unique = [...new Set(flaggedWords.map((w) => w.word))];
    saveVocab({
      kind: "word",
      language,
      text: unique.join(" · "),
      notes: `Flagged in Voice Check (${new Date().toLocaleDateString()})`,
    });
    setSavedFlagged(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="chip border-teal-glow/40 text-teal-glow">Open-source DSP + Phoneme check</span>
          <h1 className="mt-2 text-2xl font-bold">Voice &amp; pronunciation check</h1>
          <p className="mt-0.5 text-sm text-ink-400">
            Read a 1–2 min passage aloud to spot mispronounced words, check pitch floor &amp; catch trailing volume.
          </p>
        </div>
      </div>

      {/* Step 1: Passage */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-ink-400">1. Passage to read aloud</label>
          <select
            className="rounded-lg border border-ink-600 bg-ink-800 px-2 py-1 text-xs"
            value={language}
            onChange={(e) => setLanguage(e.target.value as "hindi" | "english")}
            aria-label="Passage language"
          >
            <option value="hindi">Hindi</option>
            <option value="english">English</option>
          </select>
        </div>

        <select
          className="input py-2 text-xs"
          value={selectedPreset}
          onChange={(e) => onPresetChange(e.target.value)}
          aria-label="Choose a passage"
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
          <option value="custom">Custom text…</option>
        </select>

        <textarea
          className={`input min-h-28 text-base leading-relaxed ${language === "hindi" ? "deva" : ""}`}
          value={text}
          onChange={(e) => {
            setSelectedPreset("custom");
            setText(e.target.value);
          }}
          placeholder="Paste a 1–2 minute Hindi or English passage…"
        />
      </div>

      {/* Step 2: Record or Upload */}
      <div className="card space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-ink-400">2. Record or upload (up to 2 min)</div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`btn flex-1 ${recording ? "bg-red-500 text-white" : "btn-primary"}`}
            onClick={toggleRecord}
          >
            <IconMic width={18} height={18} className={recording ? "animate-pulse" : ""} />
            {recording ? `Stop (${fmtDuration(recSec)} / 2:00)` : "Record speech"}
          </button>

          <label className="btn-ghost cursor-pointer">
            Upload audio
            <input type="file" accept="audio/*" className="hidden" onChange={onUpload} />
          </label>
        </div>

        {audioUrl && (
          <div className="space-y-2 pt-1">
            <audio ref={audioElRef} src={audioUrl} controls className="h-9 w-full" />
            <button
              type="button"
              className="btn-primary w-full"
              disabled={busy || !text.trim()}
              onClick={runAnalysis}
            >
              {busy ? "Analyzing…" : "Analyze pronunciation & voice"}
            </button>
          </div>
        )}

        {statusMsg && <p className="text-xs text-saffron-300">{statusMsg}</p>}
        {err && <p className="text-xs text-red-400">{err}</p>}

        <p className="text-[11px] leading-relaxed text-ink-400">
          Pitch, breath sustain &amp; volume metrics run <b>100% locally in your browser (₹0)</b>. Word pronunciation scoring uses open-source Allosaurus + eSpeak-ng + PanPhon (no paid AI APIs); uploaded clips are deleted right after scoring.
        </p>
      </div>

      {/* Step 3: Results */}
      {report && (
        <div className="space-y-4">
          {report.notice && (
            <div className="rounded-2xl border border-saffron-500/30 bg-saffron-500/10 p-3 text-xs text-saffron-200">
              {report.notice}
            </div>
          )}

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <Stat
              label="Pronunciation clarity"
              value={report.overall_score !== null ? `${report.overall_score}/100` : "—"}
              hint={report.overall_score !== null ? `${report.flagged_count} flagged word${report.flagged_count === 1 ? "" : "s"}` : "Acoustics only"}
            />
            <Stat
              label="Pitch / Kharaj floor"
              value={report.acoustics.kharaj_floor_hz ? `${report.acoustics.kharaj_floor_hz} Hz` : "—"}
              hint={
                report.acoustics.pitch_median_hz
                  ? `Median ${report.acoustics.pitch_median_hz} Hz (${report.acoustics.pitch_delta_semitones ?? 0} st)`
                  : "Record voiced speech"
              }
            />
            <Stat
              label="Longest sustain"
              value={`${report.acoustics.longest_sustain_sec}s`}
              hint={`${report.acoustics.pause_count} pauses · ${report.acoustics.estimated_wpm ?? "—"} WPM`}
            />
            <Stat
              label="Sentence-end volume"
              value={`${report.acoustics.end_volume_drop_db > 0 ? "+" : ""}${report.acoustics.end_volume_drop_db} dB`}
              hint={report.acoustics.end_volume_drop_db <= -4 ? "Voice faded at end!" : "Steady carry"}
            />
          </div>

          {/* Clickable Word Transcript */}
          {report.words.length > 0 && (
            <Section title="Tap any word to replay your audio">
              <div className="card">
                <div className={`flex flex-wrap gap-1.5 leading-relaxed ${language === "hindi" ? "deva text-lg" : "text-base"}`}>
                  {report.words.map((w, i) => {
                    const tone =
                      w.status === "good"
                        ? "border-teal-glow/30 bg-teal-glow/10 text-ink-100"
                        : w.status === "borderline"
                          ? "border-saffron-500/50 bg-saffron-500/15 text-saffron-200"
                          : "border-red-500/60 bg-red-500/20 text-red-200 font-semibold";
                    return (
                      <button
                        key={`${w.word}-${i}`}
                        type="button"
                        onClick={() => playWordSlice(w, i)}
                        title={`Score ${w.score}/100 · tap to replay`}
                        className={`rounded-lg border px-2 py-0.5 transition ${tone} ${
                          playingWordIdx === i ? "ring-2 ring-white" : ""
                        }`}
                      >
                        {w.word}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-ink-400">
                  <span className="text-teal-glow">● Clear (78+)</span>
                  <span className="text-saffron-300">● Borderline (58–77)</span>
                  <span className="text-red-300">● Mispronounced (&lt;58)</span>
                </div>
              </div>
            </Section>
          )}

          {/* Flagged Word Tips + Save to My Bank */}
          {flaggedWords.length > 0 && (
            <Section
              title={`Words to practise (${flaggedWords.length})`}
              action={
                savedFlagged ? (
                  <span className="inline-flex items-center gap-1 text-xs text-teal-glow">
                    <IconCheck width={14} height={14} /> Saved to My bank
                  </span>
                ) : (
                  <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-saffron-300 hover:underline" onClick={saveFlaggedToBank}>
                    <IconPlus width={14} height={14} /> Save to My bank
                  </button>
                )
              }
            >
              <div className="space-y-2">
                {flaggedWords.map((w, i) => {
                  const fullIdx = report.words.indexOf(w);
                  return (
                    <div key={`${w.word}-${i}`} className="card space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${language === "hindi" ? "deva text-lg" : ""}`}>{w.word}</span>
                          <span className={`chip ${w.status === "mispronounced" ? "border-red-500/50 text-red-300" : "border-saffron-500/50 text-saffron-300"}`}>
                            {w.score}/100
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn-ghost px-2.5 py-1 text-xs"
                          onClick={() => playWordSlice(w, fullIdx)}
                        >
                          <IconPlay width={12} height={12} /> Hear
                        </button>
                      </div>
                      {(w.expected_ipa || w.heard_ipa) && (
                        <div className="text-[11px] font-mono text-ink-400">
                          Expected: <span className="text-ink-200">/{w.expected_ipa}/</span> · Heard:{" "}
                          <span className="text-saffron-300">/{w.heard_ipa || "—"}/</span>
                        </div>
                      )}
                      {w.tip && <p className="text-xs text-ink-300">{w.tip}</p>}
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          <p className="text-center text-[10px] text-ink-400">
            Engine: {report.engine} · <Link to="/vocab" className="underline">Open My bank</Link>
          </p>
        </div>
      )}
    </div>
  );
}
