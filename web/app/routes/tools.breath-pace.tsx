import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/tools.breath-pace";
import { IconMic } from "~/components/icons";
import { analyzeAudioBlob, estimateLiveFrame } from "~/lib/dsp";
import { buildMeta, canonical, jsonLd } from "~/lib/seo";
import { renderVoiceCardDataUrl, shareOrDownloadPng } from "~/lib/share-card";

export function meta({}: Route.MetaArgs) {
  return buildMeta({
    title: "Free Breath Hold (Aakar MPT) & Speaking Pace (WPM) Test | Speech & Voice Studio",
    description:
      "Test your Maximum Phonation Time (Aakar breath hold in seconds) and Hindi/English speaking speed (WPM) free in your browser — and export a PNG Voice Card.",
    path: "/tools/breath-pace",
  });
}

const PACE_PROMPTS = {
  english: {
    label: "English (42 words)",
    words: 42,
    text: "Great speakers never rush their ideas. When you breathe low into your belly and finish every consonant cleanly, listeners lean forward. Pause before the word that matters most, hold the room with calm energy, and let your final syllable land clearly.",
  },
  hindi: {
    label: "Hindi Devanagari (40 words)",
    words: 40,
    text: "स्पष्ट और प्रभावी आवाज़ का रहस्य तेज़ बोलने में नहीं, बल्कि सही साँस और ठहराव में है। जब आप हर अक्षर को पूरा समय देते हैं और वाक्य के अंत तक अपनी ऊर्जा बनाए रखते हैं, तो श्रोता स्वतः जुड़ जाते हैं।",
  },
  roman: {
    label: "Hinglish / Roman (40 words)",
    words: 40,
    text: "Spasht aur prabhavi aawaz ka rahasya tez bolne mein nahi, balki sahi saans aur thehrav mein hai. Jab aap har akshar ko poora samay dete hain aur vakya ke ant tak apni oorja banaye rakhte hain, toh shrota jud jaate hain.",
  },
};

function mptGrade(sec: number): string {
  if (sec < 12) return "Building Base (<12s)";
  if (sec < 18) return "Solid Conversational (12–18s)";
  if (sec < 25) return "Strong Stage Support (18–25s)";
  return "Pro Breath Mastery (25s+)";
}

function wpmGrade(wpm: number): string {
  if (wpm < 110) return "Slow & Deliberate";
  if (wpm <= 155) return "Ideal Broadcast Clarity";
  if (wpm <= 180) return "Fast Conversational";
  return "Rushed — Add Pauses";
}

export default function BreathPaceTool() {
  const [tab, setTab] = useState<"breath" | "pace">("breath");
  const [lang, setLang] = useState<keyof typeof PACE_PROMPTS>("english");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [voiceActive, setVoiceActive] = useState(false);
  const [breathResult, setBreathResult] = useState<number | null>(null);
  const [paceResult, setPaceResult] = useState<{ wpm: number; sec: number } | null>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const startRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const silenceTicksRef = useRef<number>(0);
  const heardVoiceRef = useRef<boolean>(false);

  const stopTimer = (save = true) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setRunning(false);
    setVoiceActive(false);

    if (save && startRef.current > 0) {
      const sec = Math.max(0.5, Math.round(((performance.now() - startRef.current) / 1000) * 10) / 10);
      setElapsed(sec);
      if (tab === "breath") {
        setBreathResult(sec);
      } else {
        const wpm = Math.round((PACE_PROMPTS[lang].words / sec) * 60);
        setPaceResult({ wpm, sec });
      }
    }
  };

  useEffect(() => () => stopTimer(false), []);

  const startBreathOrPace = async (useMic: boolean) => {
    setErr(null);
    setCardUrl(null);
    setShareMsg(null);
    setElapsed(0);
    heardVoiceRef.current = false;
    silenceTicksRef.current = 0;

    let analyser: AnalyserNode | null = null;
    let sr = 16000;
    if (useMic && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        const src = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        src.connect(analyser);
        ctxRef.current = ctx;
        streamRef.current = stream;
        sr = ctx.sampleRate;
      } catch {
        setErr("Mic unavailable — running in manual stopwatch mode (tap Stop when finished).");
      }
    }

    startRef.current = performance.now();
    setRunning(true);
    const buf = analyser ? new Float32Array(analyser.fftSize) : null;

    timerRef.current = window.setInterval(() => {
      const sec = (performance.now() - startRef.current) / 1000;
      setElapsed(Math.round(sec * 10) / 10);

      if (analyser && buf && tab === "breath") {
        analyser.getFloatTimeDomainData(buf);
        const { rms } = estimateLiveFrame(buf, sr);
        const speaking = rms >= 0.015;
        setVoiceActive(speaking);
        if (speaking) {
          if (!heardVoiceRef.current) {
            heardVoiceRef.current = true;
            startRef.current = performance.now();
          }
          silenceTicksRef.current = 0;
        } else if (heardVoiceRef.current) {
          silenceTicksRef.current++;
          // Auto-stop after 1.1s of silence once voice started
          if (silenceTicksRef.current >= 11) {
            stopTimer(true);
          }
        }
      }
    }, 100);
  };

  const handleUploadBreath = async (file: File) => {
    setErr(null);
    setCardUrl(null);
    try {
      const m = await analyzeAudioBlob(file, tab === "pace" ? PACE_PROMPTS[lang].words : 0);
      if (tab === "breath") {
        setBreathResult(Math.max(0.5, Math.round(m.longest_sustain_sec * 10) / 10));
      } else {
        const wpm = m.estimated_wpm ?? Math.round((PACE_PROMPTS[lang].words / Math.max(1, m.duration_sec)) * 60);
        setPaceResult({ wpm, sec: Math.round(m.duration_sec * 10) / 10 });
      }
    } catch (e) {
      setErr((e as Error).message || "Could not decode audio.");
    }
  };

  const generateCard = () => {
    if (tab === "breath" && breathResult !== null) {
      setCardUrl(
        renderVoiceCardDataUrl({
          badge: "Aakar Breath Hold · MPT Test",
          headline: `${breathResult.toFixed(1)} sec`,
          subheadline: mptGrade(breathResult),
          accent: "lotus",
          metrics: [
            { label: "Sustain Time", value: `${breathResult.toFixed(1)}s` },
            { label: "90-Day Target", value: "25.0s+" },
            { label: "Stage Benchmark", value: "18–25s" },
            { label: "Drill Match", value: "Aakar + Nadi" },
          ],
        }),
      );
    } else if (tab === "pace" && paceResult) {
      setCardUrl(
        renderVoiceCardDataUrl({
          badge: "Speaking Pace · WPM Test",
          headline: `${paceResult.wpm} WPM`,
          subheadline: wpmGrade(paceResult.wpm),
          accent: "lotus",
          metrics: [
            { label: "Speaking Speed", value: `${paceResult.wpm} WPM` },
            { label: "Read Duration", value: `${paceResult.sec}s` },
            { label: "Ideal Broadcast", value: "120–155 WPM" },
            { label: "Script", value: PACE_PROMPTS[lang].label.split(" ")[0] },
          ],
        }),
      );
    }
  };

  const ld = jsonLd({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Free Breath Hold (Aakar MPT) & Speaking Pace (WPM) Test",
    url: canonical("/tools/breath-pace"),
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
          Breath Hold (Aakar) &amp; Speaking Pace Test
        </h1>
        <p className="mt-2 text-sm text-ink-300">
          Measure how long you can sustain a steady vocal tone on one breath (Maximum Phonation Time) or check if you rush your Hindi/English delivery.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            stopTimer(false);
            setTab("breath");
            setCardUrl(null);
          }}
          className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${
            tab === "breath" ? "border-lotus-400 bg-lotus-400/15 text-lotus-400" : "border-ink-700 text-ink-400"
          }`}
        >
          1. Aakar Breath Hold (sec)
        </button>
        <button
          type="button"
          onClick={() => {
            stopTimer(false);
            setTab("pace");
            setCardUrl(null);
          }}
          className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${
            tab === "pace" ? "border-lotus-400 bg-lotus-400/15 text-lotus-400" : "border-ink-700 text-ink-400"
          }`}
        >
          2. Speaking Pace (WPM)
        </button>
      </div>

      <div className="card space-y-5 border-lotus-400/30">
        {tab === "breath" ? (
          <>
            <p className="text-sm text-ink-300">
              Take one comfortable belly breath, tap <b>Start</b>, and sustain a smooth, steady <b>“Aaaaaaa…”</b> at conversational volume until your breath runs out comfortably (no throat squeezing).
            </p>
            <div className="text-center">
              <div className="text-6xl font-extrabold tabular-nums text-lotus-400" data-testid="breath-sec-readout">
                {running ? `${elapsed.toFixed(1)}s` : breathResult !== null ? `${breathResult.toFixed(1)}s` : "0.0s"}
              </div>
              <div className="mt-1 text-xs text-ink-400">
                {running
                  ? voiceActive
                    ? "Voice detected — keep steady!"
                    : "Waiting for steady 'Aaaa…' or tap Stop manually"
                  : breathResult !== null
                    ? mptGrade(breathResult)
                    : "Target: 15s (Beginner) → 25s+ (Pro Stage Support)"}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(PACE_PROMPTS) as (keyof typeof PACE_PROMPTS)[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLang(k)}
                  className={`rounded-lg border px-2.5 py-1 text-xs ${
                    lang === k ? "border-saffron-500 bg-saffron-500/15 text-saffron-300" : "border-ink-700 text-ink-400"
                  }`}
                >
                  {PACE_PROMPTS[k].label}
                </button>
              ))}
            </div>
            <blockquote className={`rounded-xl bg-ink-950 p-4 text-base leading-relaxed text-ink-100 ${lang === "hindi" ? "deva" : ""}`}>
              {PACE_PROMPTS[lang].text}
            </blockquote>
            <div className="text-center">
              <div className="text-5xl font-extrabold tabular-nums text-lotus-400" data-testid="pace-wpm-readout">
                {running ? `${elapsed.toFixed(1)}s` : paceResult ? `${paceResult.wpm} WPM` : "Ready"}
              </div>
              <div className="mt-1 text-xs text-ink-400">
                {running
                  ? "Read the passage aloud at your natural pace, then tap Stop."
                  : paceResult
                    ? `${wpmGrade(paceResult.wpm)} · Read in ${paceResult.sec}s`
                    : "Ideal clear broadcast & interview speed: 120–155 WPM"}
              </div>
            </div>
          </>
        )}

        <div className="flex flex-wrap justify-center gap-2">
          {running ? (
            <button type="button" onClick={() => stopTimer(true)} className="btn bg-red-500 px-6 py-3 text-sm text-white">
              Stop &amp; score
            </button>
          ) : (
            <>
              <button type="button" onClick={() => startBreathOrPace(true)} className="btn-primary px-5 py-3 text-sm">
                <IconMic width={16} height={16} /> Start with mic
              </button>
              <button type="button" onClick={() => startBreathOrPace(false)} className="btn-ghost px-4 py-3 text-sm">
                Manual stopwatch
              </button>
              <label className="btn-ghost cursor-pointer px-4 py-3 text-sm">
                Upload clip
                <input
                  type="file"
                  accept="audio/*"
                  data-testid="breath-upload-input"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadBreath(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
        </div>
        {err && <p className="text-center text-xs text-amber-300">{err}</p>}
      </div>

      {((tab === "breath" && breathResult !== null) || (tab === "pace" && paceResult !== null)) && (
        <div className="card space-y-4 border-teal-glow/30 bg-teal-glow/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={generateCard} className="btn-primary text-sm">
              Generate Shareable PNG Card
            </button>
            <Link to="/practice?type=quick&min=5" className="btn-ghost text-sm">
              5-min Nadi Shodhana &amp; Breath Warm-up →
            </Link>
          </div>

          {cardUrl && (
            <div className="space-y-3 rounded-2xl border border-ink-700 bg-ink-950 p-4">
              <img src={cardUrl} alt="Shareable Breath & Pace Card" className="mx-auto max-h-[420px] rounded-xl border border-ink-700" />
              <div className="flex justify-center">
                <button
                  type="button"
                  className="btn-primary text-xs"
                  onClick={async () => {
                    const m = await shareOrDownloadPng(
                      cardUrl,
                      tab === "breath" ? `aakar-breath-${breathResult}s.png` : `speaking-pace-${paceResult?.wpm}wpm.png`,
                      tab === "breath" ? `My Aakar Breath Hold: ${breathResult}s` : `My Speaking Pace: ${paceResult?.wpm} WPM`,
                      "Tested my breath control & speaking pace free on Speech & Voice Studio!",
                    );
                    setShareMsg(m === "shared" ? "Shared!" : "PNG Voice Card downloaded!");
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
    </div>
  );
}
