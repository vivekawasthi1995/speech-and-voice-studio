import { Link } from "react-router";
import type { Route } from "./+types/tools";
import { buildMeta, canonical, jsonLd } from "~/lib/seo";

export function meta({}: Route.MetaArgs) {
  return buildMeta({
    title: "Free Online Voice Tools: Pitch Analyzer, Volume Meter & Breath Test | Speech & Voice Studio",
    description:
      "Measure your voice pitch (Hz), deepest Kharaj bass note, stage volume (dB), breath hold (Aakar MPT), and speaking pace (WPM) free in your browser — and export a shareable PNG Voice Card.",
    path: "/tools",
  });
}

const TOOLS = [
  {
    to: "/tools/voice-pitch",
    tag: "Most Popular",
    accent: "text-saffron-300 border-saffron-500/40",
    title: "Voice Pitch & Deepest Tone Analyzer (Hz)",
    desc: "See your live speaking pitch in Hz & musical note, find your deepest relaxed Kharaj floor, measure vocal range in semitones, and export your Voice Archetype PNG card.",
    metrics: ["Live Pitch (Hz)", "Deepest Kharaj Note", "Vocal Range (st)", "PNG Share Card"],
  },
  {
    to: "/tools/volume-meter",
    tag: "Stage & Mic",
    accent: "text-teal-glow border-teal-glow/40",
    title: "Live Volume & Stage Projection Meter (dB)",
    desc: "Test whether your voice carries to the back row or drops off at the end of sentences. Track peak dB, average projection, and trailing volume drop live.",
    metrics: ["Live Volume (dB)", "Projection Tier", "End-Drop Check", "PNG Share Card"],
  },
  {
    to: "/tools/breath-pace",
    tag: "Stamina & Clarity",
    accent: "text-lotus-400 border-lotus-400/40",
    title: "Breath Hold (Aakar MPT) & Speaking Pace (WPM)",
    desc: "Auto-timing Aakar breath-sustain stopwatch plus a 30-second Hindi & English speaking pace test to fix rushed speech and mid-sentence gasping.",
    metrics: ["Aakar Sustain (sec)", "Speaking WPM", "Pause Rhythm", "PNG Share Card"],
  },
  {
    to: "/voice-check",
    tag: "Hindi + English",
    accent: "text-ink-200 border-ink-600",
    title: "Pronunciation & Mispronounced Word Checker",
    desc: "Read a short Hindi or English passage and spot word-level pronunciation misses, pitch stability, and breath pauses — free in your browser.",
    metrics: ["Word Highlights", "Audio Replay", "Nuqta & Clarity", "Local Privacy"],
  },
];

export default function ToolsHub() {
  const ld = jsonLd({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free Online Voice & Speech Testing Tools",
    url: canonical("/tools"),
    description:
      "Browser-based voice pitch analyzer, deepest bass tone finder, stage volume meter, and breath hold stopwatch with shareable PNG voice cards.",
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />

      <section className="text-center">
        <span className="chip border-saffron-500/40 text-saffron-300">100% Free · Runs Locally in Browser · Export PNG Card</span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
          Test your voice in 30 seconds
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-ink-300">
          Measure your exact pitch (Hz), deepest comfortable bass note, projection volume (dB), breath hold, and speaking speed —
          zero audio leaves your device, and every tool exports a shareable PNG Voice Card for Instagram, WhatsApp &amp; X.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className="card group flex flex-col justify-between transition hover:border-saffron-500/50"
          >
            <div>
              <span className={`chip ${t.accent}`}>{t.tag}</span>
              <h2 className="mt-3 text-lg font-bold group-hover:text-saffron-300">{t.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{t.desc}</p>
            </div>
            <div className="mt-4">
              <div className="flex flex-wrap gap-1.5">
                {t.metrics.map((m) => (
                  <span key={m} className="rounded-lg bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300">{m}</span>
                ))}
              </div>
              <div className="mt-4 text-xs font-bold text-saffron-300">Open tool →</div>
            </div>
          </Link>
        ))}
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-4 border-saffron-500/30 bg-gradient-to-r from-saffron-500/10 to-teal-glow/10">
        <div>
          <h2 className="text-lg font-bold">Want to actually deepen &amp; clarify your voice?</h2>
          <p className="text-sm text-ink-300">Try a free 5-minute guided warm-up or build a custom 90-day Hindi + English routine.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/practice?type=quick&min=5" className="btn-ghost text-sm">5-min warm-up</Link>
          <Link to="/start" className="btn-primary text-sm">Build my plan</Link>
        </div>
      </section>
    </div>
  );
}
