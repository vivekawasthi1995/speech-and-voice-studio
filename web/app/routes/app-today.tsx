import { Link } from "react-router";
import type { Route } from "./+types/app-today";
import { SignInNudge, UpgradeCard, useAccess } from "~/components/Access";
import { InstallPrompt } from "~/components/InstallPrompt";
import { IconCheck, IconFlame, IconPlay } from "~/components/icons";
import { Section } from "~/components/ui";
import { CheckpointCard, dueCheckpoint } from "~/components/Checkpoint";
import { FREE_PROGRAM_WEEKS, PHASE_LABELS } from "~/lib/catalog";
import { downloadDailyReminderIcs } from "~/lib/calendar";
import { QuickRoutines } from "~/components/QuickRoutines";
import { fmtMinutes } from "~/lib/dates";
import { useStore } from "~/lib/store";
import { computeStats, useProgram } from "~/lib/useProgram";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Today | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

export default function Today() {
  const program = useProgram();
  const sessions = useStore((s) => s.sessions);
  const routines = useStore((s) => s.customRoutines);
  const checkpoints = useStore((s) => s.checkpoints);
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const { pro, signedIn } = useAccess();
  const stats = computeStats(sessions);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (!program) {
    return (
      <div className="space-y-4">
        <div className="card bg-gradient-to-br from-saffron-500/15 to-lotus-400/5">
          <h1 className="text-2xl font-bold">Let's build your routine</h1>
          <p className="mt-1 text-sm text-ink-300">4 quick questions → a personalised daily plan that levels up every week.</p>
          <Link to="/start" className="btn-primary mt-4 w-full">Start (1 min)</Link>
        </div>
        <QuickRoutines />
        <InstallPrompt />
      </div>
    );
  }

  const { profile, plan, nextIndex, doneRefs, todayDone } = program;
  const locked = !pro && profile.programWeek > FREE_PROGRAM_WEEKS;
  const next = nextIndex !== null ? plan[nextIndex] : null;
  const checkpointWeek = dueCheckpoint(profile.programWeek, checkpoints);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm text-ink-400">{greet}</p>
          <h1 className="text-2xl font-bold">
            {program.inMaintenance
              ? "Maintenance mode"
              : pro
                ? `Week ${profile.programWeek} of 13`
                : `Week ${profile.programWeek} of ${FREE_PROGRAM_WEEKS}`}
          </h1>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-ink-800 px-3 py-1.5 text-sm">
          <IconFlame width={16} height={16} className="text-saffron-400" />
          <b>{stats.streak}</b> <span className="text-ink-400">day streak</span>
        </div>
      </div>

      {checkpointWeek && <CheckpointCard week={checkpointWeek} />}

      {/* Quiet Mode & Daily Reminder bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink-800 bg-ink-900/70 px-3 py-2 text-xs">
        <button
          type="button"
          aria-pressed={!!prefs.quietMode}
          onClick={() => setPrefs({ quietMode: !prefs.quietMode })}
          className={`rounded-full border px-3 py-1 font-semibold transition ${
            prefs.quietMode
              ? "border-teal-glow bg-teal-glow/15 text-teal-glow"
              : "border-ink-700 text-ink-300 hover:border-ink-500"
          }`}
        >
          {prefs.quietMode ? "🤫 Quiet room mode: ON" : "🤫 Quiet room mode: OFF"}
        </button>
        <button
          type="button"
          onClick={() => downloadDailyReminderIcs(prefs.reminderTime || "07:30", profile.minutesPerDay)}
          className="text-saffron-300 hover:underline"
        >
          📅 Daily reminder (.ics)
        </button>
      </div>

      {/* Week strip */}
      <div className="card">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="font-semibold">This week</span>
          <span className="text-ink-400">
            {doneRefs.size}/{plan.length} sessions · day {program.dayOfWeek} of 7
          </span>
        </div>
        <div className="flex gap-2">
          {plan.map((r, i) => {
            const done = doneRefs.has(r.refId);
            const isNext = i === nextIndex;
            return (
              <div
                key={r.refId}
                className={`flex h-10 flex-1 items-center justify-center rounded-xl text-xs font-semibold ${
                  done ? "bg-saffron-500 text-ink-950" : isNext ? "border-2 border-saffron-500 text-saffron-300" : "bg-ink-800 text-ink-400"
                }`}
              >
                {done ? <IconCheck width={16} height={16} /> : `D${i + 1}`}
              </div>
            );
          })}
        </div>
      </div>

      {locked ? (
        <UpgradeCard reason={`You've finished your ${FREE_PROGRAM_WEEKS} free weeks! Week ${profile.programWeek} has new, harder drills waiting.`} />
      ) : program.loading && plan.length === 0 ? (
        <div className="card animate-pulse space-y-3">
          <div className="h-4 w-32 rounded bg-ink-800" />
          <div className="h-6 w-48 rounded bg-ink-800" />
          <div className="h-24 rounded-xl bg-ink-800/70" />
        </div>
      ) : next ? (
        <div className="card border-saffron-500/40">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-saffron-300">
                {todayDone ? "Bonus session" : "Today's routine"} · Day {nextIndex! + 1}
              </div>
              <div className="mt-1 text-lg font-bold">{next.title}</div>
              <div className="text-sm text-ink-400">
                {fmtMinutes(next.totalSec)} · {next.blocks.length} drills
              </div>
            </div>
            <Link
              to={`/practice?type=program&day=${nextIndex! + 1}`}
              className="grid h-14 w-14 place-items-center rounded-full bg-saffron-500 text-ink-950 shadow-lg shadow-saffron-500/30"
              aria-label="Start today's routine"
            >
              <IconPlay width={26} height={26} />
            </Link>
          </div>
          <ol className="mt-4 space-y-1.5">
            {next.blocks.map((b, i) => (
              <li key={b.key} className="flex items-center gap-3 text-sm">
                <span className="w-5 text-right text-xs text-ink-400">{i + 1}</span>
                <span className="flex-1 truncate">{b.title}</span>
                <span className="text-xs text-ink-400">{b.phase ? PHASE_LABELS[b.phase] : ""}</span>
                <span className="w-12 text-right text-xs text-ink-300">{Math.round(b.durationSec / 60 * 10) / 10}m</span>
              </li>
            ))}
          </ol>
          {typeof next.meta?.nadiRatio !== "undefined" && (
            <p className="mt-3 rounded-xl bg-ink-800 px-3 py-2 text-xs text-ink-300">
              This week's targets: Nadi Shodhana <b>{(next.meta.nadiRatio as number[]).join("-")}</b> · Aakar{" "}
              <b>{(next.meta.aakarTargetSec as number[]).join("–")}s</b> · {String(next.meta.twisterTempo)}
            </p>
          )}
          <Link to="/plan" className="btn-quiet mt-2 w-full">See full week & projection →</Link>
        </div>
      ) : (
        <div className="card text-center">
          <div className="text-3xl">🎉</div>
          <div className="mt-2 font-semibold">All {plan.length} sessions done this week!</div>
          <p className="text-sm text-ink-400">Next week's routine unlocks on day 8. Do a quick warm-up or a custom routine meanwhile.</p>
        </div>
      )}

      {!signedIn && sessions.length > 0 && <SignInNudge />}

      <QuickRoutines />

      <Link to="/voice-check" className="card group flex items-center justify-between border-teal-glow/30 bg-teal-glow/5">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-teal-glow">Pronunciation &amp; Pitch Check</div>
          <div className="mt-0.5 font-semibold">Check mispronounced words &amp; voice metrics</div>
          <div className="text-xs text-ink-400">Record or upload 1–2 min speech · tap flagged words to replay</div>
        </div>
        <span className="text-xs font-semibold text-teal-glow group-hover:underline">Open →</span>
      </Link>

      <Section title="My routines" action={<Link to="/routines" className="text-xs text-saffron-300">Manage</Link>}>
        {routines.length === 0 ? (
          <Link to="/routines/new" className="card block text-sm text-ink-300">
            + Create a custom routine (e.g. 3-min pre-audition drill)
          </Link>
        ) : (
          <div className="grid gap-2">
            {routines.slice(0, 3).map((r) => (
              <Link key={r.id} to={`/practice?type=custom&id=${r.id}`} className="card flex items-center justify-between">
                <span className="font-medium">{r.name}</span>
                <span className="text-xs text-ink-400">{fmtMinutes(r.items.reduce((a, i) => a + i.durationSec, 0))} ▶</span>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <InstallPrompt />
    </div>
  );
}
