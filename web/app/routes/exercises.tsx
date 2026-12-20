import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/exercises";
import { BOTTLENECKS, PHASE_LABELS } from "~/lib/catalog";
import { EXERCISES } from "~/lib/data";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Voice & Speech Exercise Library (71 Hindi + English Drills)",
    description:
      "Browse 71 structured voice and speech exercises for actors, voice-over artists and speakers: Nadi Shodhana, Kharaj bass, Hindi nuqta & articulation, breath sustain, SOVT and stage projection.",
    path: "/exercises",
  });
}

export default function ExercisesLibrary() {
  const [search, setSearch] = useState("");
  const [bottleneck, setBottleneck] = useState("all");
  const [language, setLanguage] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [phase, setPhase] = useState("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((e) => {
      if (bottleneck !== "all" && e.primary_bottleneck !== bottleneck) return false;
      if (language !== "all" && e.language_priority !== language) return false;
      if (difficulty !== "all" && e.difficulty !== difficulty) return false;
      if (phase !== "all" && e.routine_phase !== phase) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.hindi_name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.primary_bottleneck.toLowerCase().includes(q)
      );
    });
  }, [search, bottleneck, language, difficulty, phase]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${SITE.name} — Voice & Speech Exercise Library`,
    numberOfItems: EXERCISES.length,
    itemListElement: EXERCISES.map((e, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: e.name,
      url: `${SITE.url}/exercises/${e.id.toLowerCase()}`,
    })),
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip border-saffron-500/40 text-saffron-300">{EXERCISES.length} source-verified drills</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Voice &amp; Speech Exercise Library</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-300">
            Bilingual Hindi (P0) &amp; English (P1) exercises organised across 7 physiological phases — from tension release and pranayama to articulation, prosody and vocal cooldown.
          </p>
        </div>
        <Link to="/start" className="btn-primary">Build my routine</Link>
      </div>

      {/* Filters */}
      <div className="card mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input
          className="input py-2 text-sm lg:col-span-2"
          placeholder="Search exercise, Hindi name, or ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input py-2 text-sm" value={bottleneck} onChange={(e) => setBottleneck(e.target.value)} aria-label="Filter by focus">
          <option value="all">All focus areas</option>
          {BOTTLENECKS.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select className="input py-2 text-sm" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Filter by language">
          <option value="all">All languages</option>
          <option value="Hindi (P0)">Hindi (P0)</option>
          <option value="English (P1)">English (P1)</option>
          <option value="Both (P0/P1)">Both (P0/P1)</option>
        </select>
        <div className="flex gap-2">
          <select className="input py-2 text-sm" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Filter by level">
            <option value="all">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <select className="input py-2 text-sm" value={phase} onChange={(e) => setPhase(e.target.value)} aria-label="Filter by phase">
            <option value="all">All phases</option>
            {Object.entries(PHASE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>

      <p className="mt-4 text-xs text-ink-400">Showing {filtered.length} of {EXERCISES.length} exercises</p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ex) => (
          <Link key={ex.id} to={`/exercises/${ex.id.toLowerCase()}`} className="card flex flex-col justify-between transition hover:border-saffron-500/50">
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono font-bold text-saffron-300">{ex.id}</span>
                <span className="chip">{ex.difficulty}</span>
              </div>
              <h2 className="mt-2 font-bold leading-snug">{ex.name}</h2>
              <div className="deva mt-0.5 text-sm text-ink-400">{ex.hindi_name}</div>
              <p className="mt-2 text-xs text-ink-300">{ex.primary_bottleneck}</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink-800 pt-2 text-[11px] text-ink-400">
              <span>{PHASE_LABELS[ex.routine_phase] ?? ex.routine_phase} · {ex.recommended_duration_min} min</span>
              <span>{ex.language_priority}</span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
