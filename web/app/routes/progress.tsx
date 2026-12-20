import { Link } from "react-router";
import type { Route } from "./+types/progress";
import { SignInNudge, useAccess } from "~/components/Access";
import { BarChart } from "~/components/Charts";
import { Disclaimer, LevelBadge, ProgressBar, Section, Stat } from "~/components/ui";
import { VoiceJournal } from "~/components/VoiceJournal";
import { FOCUS_BY_KEY } from "~/lib/catalog";
import { addDays, fmtMinutes, WEEKDAY_SHORT, ymd } from "~/lib/dates";
import { estimateCurrentScores, levelFor, ratingToScore } from "~/lib/progress";
import { useStore } from "~/lib/store";
import { computeStats } from "~/lib/useProgram";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Progress & calendar | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

export default function Progress() {
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const checkpoints = useStore((s) => s.checkpoints);
  const { signedIn } = useAccess();

  const stats = computeStats(sessions);
  const today = ymd();
  const currentScores = profile ? estimateCurrentScores(profile, sessions, checkpoints) : null;

  // 28-day calendar ending today
  const cal28 = Array.from({ length: 28 }, (_, i) => {
    const d = addDays(today, i - 27);
    const mins = sessions.filter((s) => ymd(s.startedAt) === d).reduce((a, s) => a + s.durationSec / 60, 0);
    return { date: d, dayNum: Number(d.slice(8)), mins, isToday: d === today };
  });

  const barData = stats.minutesByDay.map((d) => ({
    label: WEEKDAY_SHORT[new Date(d.date + "T00:00:00").getDay()],
    value: d.minutes,
    highlight: d.date === today,
  }));

  const recent = [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 15);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Your progress</h1>
        <p className="text-sm text-ink-400">
          {stats.usualTime
            ? `You usually practise around ${stats.usualTime} (${stats.usualLabel}).`
            : "Log a session to see your routine summary."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Streak" value={`${stats.streak} days`} hint="Consecutive days" />
        <Stat label="Last 7 days" value={`${stats.daysPracticed7}/7 days`} hint={`${Math.round(stats.minutes7)} min total`} />
        <Stat label="Usual time" value={stats.usualTime ?? "—"} hint={stats.usualLabel ?? "Start practising"} />
        <Stat
          label="Total practice"
          value={fmtMinutes(stats.totalMinutes * 60)}
          hint={`${stats.totalSessions} session${stats.totalSessions === 1 ? "" : "s"}`}
        />
      </div>

      <Section title="Last 7 days (minutes)">
        <div className="card">
          <BarChart data={barData} height={130} unit="min" />
        </div>
      </Section>

      <Section title="28-day calendar">
        <div className="card">
          <div className="grid grid-cols-7 gap-2">
            {cal28.map((cell) => {
              const bg =
                cell.mins >= 25
                  ? "bg-saffron-500 text-ink-950 font-bold"
                  : cell.mins >= 10
                    ? "bg-saffron-500/60 text-ink-950 font-semibold"
                    : cell.mins > 0
                      ? "bg-saffron-500/30 text-ink-100"
                      : "bg-ink-800 text-ink-400";
              return (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${Math.round(cell.mins)} min`}
                  className={`grid aspect-square place-items-center rounded-lg text-xs ${bg} ${cell.isToday ? "ring-2 ring-teal-glow" : ""}`}
                >
                  {cell.dayNum}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-end gap-2 text-[10px] text-ink-400">
            <span>Less</span>
            <span className="h-2.5 w-2.5 rounded bg-ink-800" />
            <span className="h-2.5 w-2.5 rounded bg-saffron-500/30" />
            <span className="h-2.5 w-2.5 rounded bg-saffron-500/60" />
            <span className="h-2.5 w-2.5 rounded bg-saffron-500" />
            <span>More</span>
          </div>
        </div>
      </Section>

      {profile && currentScores ? (
        <Section title="Skill level & grading" action={<Link to="/plan" className="text-xs text-saffron-300">90-day projection</Link>}>
          <div className="card space-y-4">
            {profile.focusAreas.map((area) => {
              const start = ratingToScore(profile.ratings[area]);
              const curr = Math.round(currentScores[area] ?? start);
              const meta = FOCUS_BY_KEY[area];
              return (
                <div key={area}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">{meta.label}</span>
                    <LevelBadge level={levelFor(curr)} />
                  </div>
                  <ProgressBar value={curr} className="mt-2" />
                  <div className="mt-1 flex justify-between text-[11px] text-ink-400">
                    <span>Start: {start}/100</span>
                    <span className="text-ink-200">Current est.: {curr}/100</span>
                  </div>
                </div>
              );
            })}
            <Disclaimer />
          </div>
        </Section>
      ) : (
        <div className="card text-center text-sm">
          <p className="text-ink-300">Complete the 1-minute onboarding to track your level from Beginner to Expert.</p>
          <Link to="/start" className="btn-primary mt-3">Build my routine</Link>
        </div>
      )}

      {!signedIn && <SignInNudge />}

      <Section title="Before & After Voice Journal">
        <VoiceJournal />
      </Section>

      <Section title="Recent sessions">
        {recent.length === 0 ? (
          <div className="card text-center text-sm text-ink-400">
            No sessions logged yet. Start a free 5-minute warm-up from Today!
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map((s) => {
              const d = new Date(s.startedAt);
              return (
                <div key={s.id} className="card flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{s.title || "Practice session"}</div>
                    <div className="text-xs text-ink-400">
                      {d.toLocaleDateString([], { month: "short", day: "numeric" })} ·{" "}
                      {d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="chip capitalize">{s.kind}</span>
                    <span className="text-xs font-bold text-ink-200">{fmtMinutes(s.durationSec)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}
