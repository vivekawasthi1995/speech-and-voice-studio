import { Link } from "react-router";
import { SITE } from "~/lib/site";

export function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 font-bold tracking-tight">
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-saffron-400 to-lotus-400 text-ink-950">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2" />
        </svg>
      </span>
      <span>{SITE.shortName}</span>
    </Link>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-400">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card p-3">
      <div className="text-xs text-ink-400">{label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-ink-400">{hint}</div>}
    </div>
  );
}

export function LevelBadge({ level }: { level: string }) {
  const color =
    level === "Expert"
      ? "bg-teal-glow/15 text-teal-glow border-teal-glow/40"
      : level === "Intermediate"
        ? "bg-saffron-500/15 text-saffron-300 border-saffron-500/40"
        : "bg-lotus-400/15 text-lotus-400 border-lotus-400/40";
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${color}`}>{level}</span>;
}

export function ProgressBar({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-ink-700 ${className}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-saffron-500 to-lotus-400 transition-all"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Disclaimer({ children }: { children?: React.ReactNode }) {
  return (
    <p className="mt-3 text-[11px] leading-relaxed text-ink-400">
      {children ??
        "Estimates are based on motor-learning research and your logged practice — not a medical claim. If hoarseness lasts more than 2 weeks, see an ENT or speech-language pathologist."}
    </p>
  );
}
