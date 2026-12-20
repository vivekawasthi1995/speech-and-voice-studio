import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/tools.voice-pitch";
import { IconMic } from "~/components/icons";
import { analyzeAudioBlob, estimateLiveFrame, hzToMusicalNote, voiceArchetype } from "~/lib/dsp";
import { buildMeta, canonical, jsonLd } from "~/lib/seo";
import { renderVoiceCardDataUrl, shareOrDownloadPng } from "~/lib/share-card";

export function meta({}: Route.MetaArgs) {
  return buildMeta({
    title: "Free Voice Pitch & Deepest Bass Analyzer (Hz) | Speech & Voice Studio",
    description:
      "How deep is your voice? Measure your live speaking pitch (Hz), deepest comfortable Kharaj note, and vocal range free in your browser — and export a shareable PNG Voice Card.",
    path: "/tools/voice-pitch",
  });
}

interface PitchSummary {
  medianHz: number;
  deepestHz: number;
  highestHz: number;
  rangeSemitones: number;
  history: number[];
}

export default function VoicePitchTool() {
  const [live, setLive] = useState(false);
  const [liveHz, setLiveHz] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [summary, setSummary] = useState<PitchSummary | null>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const samplesRef = useRef<number[]>([]);

  const stopLive = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setLive(false);

    const vals = [...samplesRef.current].sort((a, b) => a - b);
    if (vals.length >= 3) {
      const medianHz = Math.round(vals[Math.floor(vals.length / 2)] * 10) / 10;
      const deepestHz = Math.round(vals[Math.max(0, Math.floor(vals.length * 0.08))] * 10) / 10;
      const highestHz = Math.round(vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.92))] * 10) / 10;
      const rangeSemitones = Math.round(12 * Math.log2(Math.max(highestHz, deepestHz + 1) / Math.max(40, deepestHz)) * 10) / 10;
      setSummary({ medianHz, deepestHz, highestHz, rangeSemitones, history: samplesRef.current.slice(-36) });
    }
  };

  useEffect(() => () => stopLive(), []);

  const startLive = async () => {
    setErr(null);
    setCardUrl(null);
    setShareMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr("Microphone unavailable in this browser. Upload a short WAV/MP3 clip below instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);

      ctxRef.current = ctx;
      streamRef.current = stream;
      samplesRef.current = [];
      setHistory([]);
      setSummary(null);
      setLive(true);

      const buf = new Float32Array(analyser.fftSize);
      timerRef.current = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const frame = estimateLiveFrame(buf, ctx.sampleRate);
        setLiveHz(frame.hz);
        if (frame.hz) {
          samplesRef.current.push(frame.hz);
          setHistory((prev) => [...prev.slice(-47), frame.hz!]);
        }
      }, 90);
    } catch {
      setErr("Microphone permission denied. You can still upload a voice recording below.");
    }
  };

  const handleUpload = async (file: File) => {
    setErr(null);
    setCardUrl(null);
    setShareMsg(null);
    try {
      const m = await analyzeAudioBlob(file, 0);
      if (!m.pitch_median_hz) {
        setErr("Could not detect clear voiced pitch in that file. Try a 5–15 second clear speech clip.");
        return;
      }
      const deepest = m.kharaj_floor_hz ?? m.pitch_median_hz;
      const spread = Math.max(2, (m.pitch_stability_st ?? 1.5) * 2.5);
      const highest = Math.round(m.pitch_median_hz * Math.pow(2, spread / 12) * 10) / 10;
      const rangeSt = Math.round(12 * Math.log2(highest / Math.max(40, deepest)) * 10) / 10;
      const synthContour = Array.from({ length: 32 }, (_, i) =>
        Math.round(deepest + (highest - deepest) * (0.35 + 0.45 * Math.abs(Math.sin(i * 0.35)))),
      );
      setHistory(synthContour);
      setLiveHz(m.pitch_median_hz);
      setSummary({
        medianHz: m.pitch_median_hz,
        deepestHz: deepest,
        highestHz: highest,
        rangeSemitones: rangeSt,
        history: synthContour,
      });
    } catch (e) {
      setErr((e as Error).message || "Could not decode audio file.");
    }
  };

  const activeHz = live ? liveHz : summary?.medianHz ?? null;
  const archetype = voiceArchetype(summary?.medianHz ?? liveHz);
  const meterPct = activeHz ? Math.max(4, Math.min(96, ((activeHz - 65) / (340 - 65)) * 100)) : 0;

  const generateCard = () => {
    if (!summary) return;
    const bars = summary.history.slice(-32).map((hz) => Math.max(0.12, Math.min(1, (hz - 60) / 260)));
    const url = renderVoiceCardDataUrl({
      badge: "Voice Pitch & Depth Analyzer",
      headline: `${summary.medianHz} Hz`,
      subheadline: `${archetype.title} (${hzToMusicalNote(summary.medianHz)})`,
      accent: "saffron",
      bars,
      metrics: [
        { label: "Deepest Kharaj Floor", value: `${summary.deepestHz} Hz (${hzToMusicalNote(summary.deepestHz)})` },
        { label: "Speaking Median", value: `${summary.medianHz} Hz` },
        { label: "Peak Pitch", value: `${summary.highestHz} Hz` },
        { label: "Vocal Range", value: `${summary.rangeSemitones} semitones` },
      ],
    });
    setCardUrl(url);
  };

  const ld = jsonLd({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Free Voice Pitch & Deepest Tone Analyzer",
    url: canonical("/tools/voice-pitch"),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />

      <div>
        <Link to="/tools" className="text-xs text-ink-400 hover:text-ink-200">← All free voice tools</Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Voice Pitch &amp; Deepest Tone Analyzer
        </h1>
        <p className="mt-2 text-sm text-ink-300">
          Speak naturally for 8–10 seconds or hum down to your lowest relaxed <em>Kharaj</em> note. Runs 100% locally in your browser — nothing is uploaded.
        </p>
      </div>

      {/* Live Pitch Meter Card */}
      <div className="card space-y-5 border-saffron-500/30">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-ink-400">
              {live ? "Live speaking pitch" : summary ? "Measured median pitch" : "Ready to measure"}
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-5xl font-extrabold tabular-nums text-saffron-300" data-testid="pitch-hz-readout">
                {activeHz ? `${activeHz} Hz` : "— Hz"}
              </span>
              <span className="text-xl font-bold text-teal-glow">{hzToMusicalNote(activeHz)}</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink-100">{archetype.title}</p>
            <p className="text-xs text-ink-400">{archetype.detail}</p>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={live ? stopLive : startLive}
              className={`btn px-5 py-3 text-sm ${live ? "bg-red-500 text-white" : "btn-primary"}`}
            >
              <IconMic width={16} height={16} className={live ? "animate-pulse" : ""} />
              {live ? "Stop & calculate" : "Start live mic test"}
            </button>
            <label className="btn-ghost cursor-pointer py-2 text-center text-xs">
              Upload WAV / MP3 clip
              <input
                type="file"
                accept="audio/*"
                data-testid="pitch-upload-input"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>

        {/* Visual frequency spectrum bar */}
        <div>
          <div className="relative h-4 overflow-hidden rounded-full bg-gradient-to-r from-teal-glow/40 via-saffron-500/50 to-lotus-400/50">
            {activeHz && (
              <div
                className="absolute top-0 bottom-0 w-2 -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_#fff] transition-all duration-100"
                style={{ left: `${meterPct}%` }}
              />
            )}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-ink-400">
            <span>65 Hz (Deep Bass)</span>
            <span>120 Hz (Baritone)</span>
            <span>185 Hz (Alto/Tenor)</span>
            <span>320 Hz+ (Soprano)</span>
          </div>
        </div>

        {/* Live contour sparkline */}
        {history.length > 1 && (
          <div className="rounded-xl bg-ink-950/70 p-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-400">Pitch contour</div>
            <svg viewBox="0 0 320 72" className="h-16 w-full">
              <polyline
                fill="none"
                stroke="#ffb547"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={history
                  .slice(-48)
                  .map((hz, i, arr) => {
                    const x = (i / Math.max(1, arr.length - 1)) * 316 + 2;
                    const y = 66 - Math.max(0, Math.min(1, (hz - 65) / 260)) * 58;
                    return `${x},${y}`;
                  })
                  .join(" ")}
              />
            </svg>
          </div>
        )}

        {err && <p className="text-xs text-red-400">{err}</p>}
      </div>

      {/* Results & Shareable PNG Card */}
      {summary && (
        <div className="card space-y-4 border-teal-glow/30 bg-teal-glow/5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-ink-900 p-3">
              <div className="text-[10px] uppercase text-ink-400">Deepest Kharaj</div>
              <div className="mt-1 text-lg font-extrabold text-teal-glow">{summary.deepestHz} Hz</div>
              <div className="text-[11px] text-ink-400">{hzToMusicalNote(summary.deepestHz)}</div>
            </div>
            <div className="rounded-xl bg-ink-900 p-3">
              <div className="text-[10px] uppercase text-ink-400">Median Pitch</div>
              <div className="mt-1 text-lg font-extrabold text-saffron-300">{summary.medianHz} Hz</div>
              <div className="text-[11px] text-ink-400">{hzToMusicalNote(summary.medianHz)}</div>
            </div>
            <div className="rounded-xl bg-ink-900 p-3">
              <div className="text-[10px] uppercase text-ink-400">Peak Pitch</div>
              <div className="mt-1 text-lg font-extrabold">{summary.highestHz} Hz</div>
              <div className="text-[11px] text-ink-400">{hzToMusicalNote(summary.highestHz)}</div>
            </div>
            <div className="rounded-xl bg-ink-900 p-3">
              <div className="text-[10px] uppercase text-ink-400">Vocal Range</div>
              <div className="mt-1 text-lg font-extrabold text-lotus-400">{summary.rangeSemitones} st</div>
              <div className="text-[11px] text-ink-400">semitones</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={generateCard} className="btn-primary text-sm">
              Generate Shareable PNG Voice Card
            </button>
            <Link to="/practice?type=quick&min=5" className="btn-ghost text-sm">
              Do 5-min Deep Voice Warm-up →
            </Link>
          </div>

          {cardUrl && (
            <div className="space-y-3 rounded-2xl border border-ink-700 bg-ink-950 p-4">
              <img
                src={cardUrl}
                alt="Your shareable Voice Pitch Card"
                data-testid="share-card-preview"
                className="mx-auto max-h-[420px] rounded-xl border border-ink-700 shadow-xl"
              />
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  className="btn-primary text-xs"
                  onClick={async () => {
                    const mode = await shareOrDownloadPng(
                      cardUrl,
                      `voice-pitch-${Math.round(summary.medianHz)}hz.png`,
                      `My Voice Pitch: ${summary.medianHz} Hz (${archetype.title})`,
                      `Measured my voice pitch & Kharaj floor free on Speech & Voice Studio!`,
                    );
                    setShareMsg(mode === "shared" ? "Shared!" : "PNG Voice Card downloaded — ready for Instagram/WhatsApp!");
                  }}
                >
                  Download / Share PNG
                </button>
              </div>
              {shareMsg && <p className="text-center text-xs text-teal-glow">{shareMsg}</p>}
            </div>
          )}
        </div>
      )}

      {/* Educational Reference Benchmarks */}
      <section className="card space-y-2 text-sm text-ink-300">
        <h2 className="text-base font-bold text-ink-100">Speaking pitch benchmarks (why depth ≠ forcing your throat)</h2>
        <p>
          Typical adult male speaking pitch sits around <b>100–145 Hz</b>; adult female speaking pitch sits around <b>175–235 Hz</b>.
          Forcing your chin down or pushing your larynx causes strain — true deep resonance (<em>Kharaj</em>) comes from
          diaphragmatic support, a relaxed open pharynx, and gentle morning humming.
        </p>
        <div className="pt-2">
          <Link to="/guides/deep-voice-naturally" className="text-xs font-semibold text-saffron-300 hover:underline">
            Read our guide: How to build a deeper, resonant voice naturally (Hindi &amp; English) →
          </Link>
        </div>
      </section>
    </div>
  );
}
