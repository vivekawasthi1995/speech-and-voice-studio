import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/plan";
import { UpgradeCard, useAccess } from "~/components/Access";
import { LineChart, SERIES_COLORS } from "~/components/Charts";
import { IconCheck, IconPlay } from "~/components/icons";
import { Disclaimer, LevelBadge, Section } from "~/components/ui";
import { BUDGETS, FREE_PROGRAM_WEEKS, PHASE_LABELS } from "~/lib/catalog";
import { fmtMinutes } from "~/lib/dates";
import { forecast, projectionSeries, ratingToScore } from "~/lib/progress";
import { useStore } from "~/lib/store";
import { useProgram } from "~/lib/useProgram";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Your 90-day plan | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

export default function Plan() {
  const [params] = useSearchParams();
  const isNew = params.get("new") === "1";
  const program = useProgram();
  const updateCommitment = useStore((s) => s.updateCommitment);
  const { pro } = useAccess();

  if (!program) {
    return (
      <div className="card text-center">
        <h1 className="text-xl font-bold">No plan yet</h1>
        <p className="mt-1 text-sm text-ink-300">Answer 4 quick questions to build your personalised 90-day voice routine.</p>
        <Link to="/start" className="btn-primary mt-4">Build my routine</Link>
      </div>
    );
  }

  const { profile, plan, doneRefs, inMaintenance } = program;
  const rows = forecast(profile);
  const locked = !pro && profile.programWeek > FREE_PROGRAM_WEEKS;

  const chartSeries = profile.focusAreas.map((area, i) => {
    const s0 = ratingToScore(profile.ratings[area]);
    const row = rows.find((r) => r.area === area)!;
    const pts = projectionSeries(s0, profile.minutesPerDay, profile.daysPerWeek, 13).map((p) => ({
      x: p.week,
      y: p.score,
    }));
    return { label: row.label, color: SERIES_COLORS[i % SERIES_COLORS.length], points: pts };
  });

  const firstMeta = plan[0]?.meta as
    | { nadiRatio?: number[]; aakarTargetSec?: number[]; twisterTempo?: string; projection?: string; maintenanceTheme?: string }
    | undefined;

  return (
    <div className="space-y-4">
      {isNew && (
        <div className="card border-saffron-500/40 bg-gradient-to-br from-saffron-500/15 to-lotus-400/5">
          <div className="text-xs font-bold uppercase tracking-wider text-saffron-300">Routine created</div>
          <h1 className="mt-1 text-2xl font-bold">Your 90-day routine is ready!</h1>
          <p className="mt-1 text-sm text-ink-300">
            Every session starts calmly with Nadi Shodhana breathing and progresses every 7 days as you stay consistent.
          </p>
          <Link to="/practice?type=program&day=1" className="btn-primary mt-4 w-full">
            <IconPlay width={18} height={18} /> Start Day 1 now
          </Link>
        </div>
      )}

      {!isNew && (
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-ink-400">{inMaintenance ? "Post-90-day standard routine" : `Week ${profile.programWeek} of 13`}</p>
            <h1 className="text-2xl font-bold">Your 90-day plan</h1>
          </div>
          <Link to="/start" className="btn-quiet text-xs text-saffron-300">Edit goals</Link>
        </div>
      )}

      {/* Interactive Commitment Simulator */}
      <div className="card">
        <h2 className="font-semibold">Commitment & improvement scope</h2>
        <p className="mt-0.5 text-xs text-ink-400">Adjust time/day or days/week to compare expected weekly gains.</p>

        <div className="mt-3 text-xs font-semibold text-ink-300">Minutes per day</div>
        <div className="mt-1.5 grid grid-cols-5 gap-1.5">
          {BUDGETS.map((b) => (
            <button
              key={b}
              className="option p-1.5 text-center text-xs font-semibold"
              aria-pressed={profile.minutesPerDay === b}
              onClick={() => updateCommitment(b, profile.daysPerWeek)}
            >
              {b}m
            </button>
          ))}
        </div>

        <div className="mt-3 text-xs font-semibold text-ink-300">Days per week</div>
        <div className="mt-1.5 grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <button
              key={d}
              className="option p-1.5 text-center text-xs font-semibold"
              aria-pressed={profile.daysPerWeek === d}
              onClick={() => updateCommitment(profile.minutesPerDay, d)}
            >
              {d}d
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-2.5">
          {rows.map((r, i) => (
            <div key={r.area} className="rounded-xl bg-ink-800/80 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
                  <span className="font-semibold">{r.label}</span>
                </div>
                <span className="text-xs font-bold text-saffron-300">+{r.firstWeekGain.toFixed(1)}%/week start</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-ink-400">Now</div>
                  <div className="mt-0.5 font-bold">{r.start}/100</div>
                  <div className="mt-1"><LevelBadge level={r.startLevel} /></div>
                </div>
                <div>
                  <div className="text-ink-400">Day 30</div>
                  <div className="mt-0.5 font-bold">{Math.round(r.d30)}/100</div>
                  <div className="mt-1"><LevelBadge level={r.level30} /></div>
                </div>
                <div>
                  <div className="text-ink-400">Day 90</div>
                  <div className="mt-0.5 font-bold">{Math.round(r.d90)}/100</div>
                  <div className="mt-1"><LevelBadge level={r.level90} /></div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-ink-950/60 p-3">
          <LineChart series={chartSeries} xLabel="Weeks" height={190} />
        </div>
        <Disclaimer />
      </div>

      {/* Weekly Progression Targets */}
      {firstMeta && (
        <div className="card">
          <h2 className="font-semibold">This week's progression targets</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-ink-800 p-2.5">
              <div className="text-ink-400">Nadi Shodhana ratio</div>
              <div className="mt-0.5 font-bold text-saffron-300">{firstMeta.nadiRatio?.join("-") ?? "4-0-4"}</div>
            </div>
            <div className="rounded-xl bg-ink-800 p-2.5">
              <div className="text-ink-400">Aakar sustain</div>
              <div className="mt-0.5 font-bold text-teal-glow">{firstMeta.aakarTargetSec?.join("–") ?? "12–16"}s</div>
            </div>
            <div className="rounded-xl bg-ink-800 p-2.5">
              <div className="text-ink-400">Projection distance</div>
              <div className="mt-0.5 font-bold">{firstMeta.projection ?? "2 ft → 10 ft"}</div>
            </div>
            <div className="rounded-xl bg-ink-800 p-2.5">
              <div className="text-ink-400">Articulation tempo</div>
              <div className="mt-0.5 font-medium">{firstMeta.twisterTempo ?? "Accuracy first"}</div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-ink-400">
            Finish at least 60% of your committed sessions in 7 days to unlock next week's harder parameters automatically.
          </p>
        </div>
      )}

      {/* This Week's Schedule */}
      <Section title={`Week ${profile.programWeek} schedule (${plan.length} sessions)`}>
        {locked ? (
          <UpgradeCard reason={`Week ${profile.programWeek} is part of the Pro 90-day program.`} />
        ) : (
          <div className="space-y-3">
            {plan.map((r, i) => {
              const done = doneRefs.has(r.refId);
              return (
                <div key={r.refId} className={`card ${done ? "border-teal-glow/40" : ""}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-ink-400">
                        <span className="font-bold text-saffron-300">Day {i + 1}</span>
                        <span>· {fmtMinutes(r.totalSec)} · {r.blocks.length} drills</span>
                        {done && (
                          <span className="inline-flex items-center gap-0.5 text-teal-glow">
                            <IconCheck width={12} height={12} /> Done
                          </span>
                        )}
                      </div>
                      <div className="truncate font-semibold">{r.title}</div>
                    </div>
                    <Link
                      to={`/practice?type=program&day=${i + 1}`}
                      className="btn-primary shrink-0 px-3 py-2 text-xs"
                    >
                      Start ▶
                    </Link>
                  </div>
                  <ol className="mt-3 space-y-1 border-t border-ink-800 pt-2.5 text-xs text-ink-300">
                    {r.blocks.map((b, j) => (
                      <li key={b.key} className="flex items-center gap-2">
                        <span className="w-4 text-right text-ink-400">{j + 1}</span>
                        <span className="flex-1 truncate">{b.title}</span>
                        <span className="text-ink-400">{b.phase ? PHASE_LABELS[b.phase] : ""}</span>
                        <span className="w-9 text-right text-ink-400">{Math.round((b.durationSec / 60) * 10) / 10}m</span>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* Post-90-day standard maintenance mode info */}
      <div className="card bg-ink-900/60">
        <div className="text-xs font-bold uppercase tracking-wider text-lotus-400">After Day 90</div>
        <h3 className="mt-1 font-semibold">Expert Maintenance Mode</h3>
        <p className="mt-1 text-sm text-ink-300">
          Once you complete Week 13, your plan automatically switches to a standard 6-day rotating maintenance routine covering:
          Bass &amp; Kharaj · Hindi Nuqta &amp; Articulation · Long-Sentence Breath · Kaku &amp; Subtext · 60-Min Stamina · Integrated Performance.
        </p>
      </div>
    </div>
  );
}
