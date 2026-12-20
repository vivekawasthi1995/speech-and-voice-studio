import { Link, useParams } from "react-router";
import type { Route } from "./+types/exercise-detail";
import { PassageCard } from "~/components/PassageCard";
import { PHASE_LABELS } from "~/lib/catalog";
import { EXERCISES, PASSAGES } from "~/lib/data";
import { SITE, seo } from "~/lib/site";

function findEx(id: string | undefined) {
  if (!id) return undefined;
  return EXERCISES.find((e) => e.id.toLowerCase() === id.toLowerCase());
}

export function meta({ params }: Route.MetaArgs) {
  const ex = findEx(params.id);
  if (!ex) return seo({ title: "Exercise not found", description: "Browse all 71 voice and speech exercises.", path: "/exercises" });
  return seo({
    title: `${ex.name} (${ex.hindi_name}) — Voice Exercise`,
    description: `${ex.primary_bottleneck} · ${ex.difficulty} · ${ex.recommended_duration_min} min. ${ex.instructions.slice(0, 140)}`,
    path: `/exercises/${ex.id.toLowerCase()}`,
  });
}

export default function ExerciseDetail() {
  const { id } = useParams();
  const ex = findEx(id);

  if (!ex) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Exercise not found</h1>
        <p className="mt-2 text-ink-300">Check our full library of {EXERCISES.length} drills.</p>
        <Link to="/exercises" className="btn-primary mt-6">Browse library</Link>
      </main>
    );
  }

  const passages = PASSAGES.filter((p) => p.target_exercise_ids.includes(ex.id));
  const related = EXERCISES.filter((e) => e.id !== ex.id && e.primary_bottleneck === ex.primary_bottleneck).slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: ex.name,
    alternateName: ex.hindi_name,
    description: ex.mechanism,
    totalTime: `PT${ex.recommended_duration_min}M`,
    step: [{ "@type": "HowToStep", text: ex.instructions }],
    url: `${SITE.url}/exercises/${ex.id.toLowerCase()}`,
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-xs text-ink-400">
        <Link to="/exercises" className="hover:text-ink-200">← Exercise library</Link>
      </nav>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-mono font-bold text-saffron-300">{ex.id}</span>
        <span className="chip">{ex.difficulty}</span>
        <span className="chip">{PHASE_LABELS[ex.routine_phase] ?? ex.routine_phase}</span>
        <span className="chip">{ex.language_priority}</span>
        <span className="chip">{ex.recommended_duration_min} min</span>
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{ex.name}</h1>
      <div className="deva mt-1 text-lg text-ink-300">{ex.hindi_name}</div>
      <p className="mt-2 text-sm text-ink-400">Focus: <b className="text-ink-200">{ex.primary_bottleneck}</b></p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/start" className="btn-primary">Build a routine with this drill ▶</Link>
        <Link to="/practice?type=quick&min=5" className="btn-ghost">Try 5-min warm-up</Link>
      </div>

      <div className="mt-8 space-y-4">
        <section className="card">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink-400">Instructions</h2>
          <p className="mt-2 leading-relaxed text-ink-200">{ex.instructions}</p>
          {ex.exact_drill_text_or_ratios && (
            <div className="mt-4 rounded-xl bg-ink-800 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-saffron-300">Exact drill text / ratios</div>
              <p className="deva mt-1.5 text-base leading-relaxed text-ink-100">{ex.exact_drill_text_or_ratios}</p>
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink-400">Why it works</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{ex.mechanism}</p>
        </section>

        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">Common mistakes &amp; safety</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-amber-100/90">{ex.common_mistakes_and_safety}</p>
          {ex.contraindications.length > 0 && (
            <p className="mt-2 text-xs text-amber-200/80">
              Auto-swapped when flagged: {ex.contraindications.join(", ")}.
            </p>
          )}
        </section>

        {passages.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Practice passages</h2>
            {passages.map((p) => (
              <PassageCard key={p.passage_id} passage={p} script="devanagari" />
            ))}
          </section>
        )}

        <section className="card text-xs text-ink-400">
          <div className="font-semibold text-ink-300">Suited for</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ex.target_professions.map((p) => <span key={p} className="chip">{p}</span>)}
          </div>
          {ex.source_name && (
            <div className="mt-3">
              Source:{" "}
              {ex.source_url ? (
                <a href={ex.source_url} target="_blank" rel="noreferrer" className="underline hover:text-ink-200">
                  {ex.source_name}
                </a>
              ) : (
                ex.source_name
              )}
            </div>
          )}
        </section>

        {related.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-bold">Related drills</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {related.map((r) => (
                <Link key={r.id} to={`/exercises/${r.id.toLowerCase()}`} className="card transition hover:border-saffron-500/40">
                  <div className="text-xs font-mono text-saffron-300">{r.id} · {r.difficulty}</div>
                  <div className="mt-1 font-semibold">{r.name}</div>
                  <div className="deva text-xs text-ink-400">{r.hindi_name}</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
