import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/exercises";
import { UpgradeCard, useAccess } from "~/components/Access";
import { BOTTLENECKS, PHASE_LABELS } from "~/lib/catalog";
import { fetchProCatalog } from "~/lib/content-api";
import type { Exercise } from "~/lib/types";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Exercise Bank (Pro) | Speech & Voice Studio" },
    { name: "robots", content: "noindex, nofollow" },
  ];
}

export default function ExercisesLibrary() {
  const { signedIn, pro } = useAccess();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [bottleneck, setBottleneck] = useState("all");
  const [language, setLanguage] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [phase, setPhase] = useState("all");

  useEffect(() => {
    if (!signedIn || !pro) {
      setExercises([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErr(null);
    fetchProCatalog()
      .then((list) => {
        if (!cancelled) {
          setExercises(list);
          setLoading(false);
        }
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setErr(e.message || "Could not load exercise bank.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, pro]);

  const filtered = useMemo(() => {
    if (!signedIn || !pro) return [];
    const q = search.trim().toLowerCase();
    return exercises.filter((e) => {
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
  }, [signedIn, pro, exercises, search, bottleneck, language, difficulty, phase]);

  if (!signedIn || !pro) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Exercise bank</h1>
          <p className="mt-1 text-sm text-ink-400">Members-only library of all 71 voice &amp; speech drills.</p>
        </div>
        <UpgradeCard
          reason={
            signedIn
              ? "Browsing the full 71-exercise bank is exclusive to Pro members so you can study techniques and build custom routines."
              : "Sign in and subscribe to Pro to browse the full 71-exercise bank and add any drill to your custom routines."
          }
        />
        <Link to="/routines" className="btn-quiet w-full text-xs">← Back to routines</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <span className="chip border-teal-glow/40 text-teal-glow">Pro library · {exercises.length || 71} drills</span>
          <h1 className="mt-2 text-2xl font-bold">Exercise bank</h1>
          <p className="mt-0.5 text-xs text-ink-400">Browse all 71 Hindi &amp; English drills or add them to a custom routine.</p>
        </div>
        <Link to="/routines/new" className="btn-primary shrink-0 py-2 text-xs">+ Routine</Link>
      </div>

      {/* Filters */}
      <div className="card space-y-2">
        <input
          className="input py-2 text-sm"
          placeholder="Search exercise, Hindi name, or ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <select className="input py-2 text-xs" value={bottleneck} onChange={(e) => setBottleneck(e.target.value)} aria-label="Filter by focus">
            <option value="all">All focus areas</option>
            {BOTTLENECKS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select className="input py-2 text-xs" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Filter by language">
            <option value="all">All languages</option>
            <option value="Hindi (P0)">Hindi (P0)</option>
            <option value="English (P1)">English (P1)</option>
            <option value="Both (P0/P1)">Both (P0/P1)</option>
          </select>
          <select className="input py-2 text-xs" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Filter by level">
            <option value="all">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <select className="input py-2 text-xs" value={phase} onChange={(e) => setPhase(e.target.value)} aria-label="Filter by phase">
            <option value="all">All phases</option>
            {Object.entries(PHASE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>

      {err && <div className="card border-red-500/40 bg-red-500/10 text-xs text-red-200">{err}</div>}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-24 animate-pulse bg-ink-900/70" />
          ))}
        </div>
      ) : (
        <>
          <p className="text-xs text-ink-400">Showing {filtered.length} of {exercises.length} exercises</p>
          <div className="space-y-2.5">
            {filtered.map((ex) => (
              <Link key={ex.id} to={`/exercises/${ex.id.toLowerCase()}`} className="card block transition hover:border-saffron-500/50">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-bold text-saffron-300">{ex.id}</span>
                  <span className="chip">{ex.difficulty}</span>
                </div>
                <h2 className="mt-1.5 font-bold leading-snug">{ex.name}</h2>
                <div className="deva mt-0.5 text-sm text-ink-400">{ex.hindi_name}</div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-ink-800 pt-2 text-[11px] text-ink-400">
                  <span>{PHASE_LABELS[ex.routine_phase] ?? ex.routine_phase} · {ex.recommended_duration_min} min</span>
                  <span>{ex.language_priority}</span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
