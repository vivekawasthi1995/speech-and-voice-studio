import { useState } from "react";
import { FOCUS_BY_KEY } from "~/lib/catalog";
import { track } from "~/lib/monitoring";
import { useStore } from "~/lib/store";
import type { Checkpoint, FocusArea } from "~/lib/types";

const THRESHOLDS = [5, 9, 13]; // ~Day 30, ~Day 60, ~Day 90

/** Highest checkpoint week <= programWeek that hasn't been logged yet, or null. */
export function dueCheckpoint(programWeek: number, checkpoints: Checkpoint[]): number | null {
  const done = new Set(checkpoints.map((c) => c.week));
  for (let i = THRESHOLDS.length - 1; i >= 0; i--) {
    const w = THRESHOLDS[i];
    if (programWeek >= w && !done.has(w)) return w;
  }
  return null;
}

const DAY_LABEL: Record<number, string> = {
  5: "Day 30",
  9: "Day 60",
  13: "Day 90",
};

export function CheckpointCard({ week }: { week: number }) {
  const profile = useStore((s) => s.profile);
  const addCheckpoint = useStore((s) => s.addCheckpoint);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [ratings, setRatings] = useState<Partial<Record<FocusArea, number>>>(() => ({ ...(profile?.ratings ?? {}) }));

  if (!profile || saved) return null;
  const label = DAY_LABEL[week] ?? `Week ${week}`;

  return (
    <div className="card border-teal-glow/40 bg-gradient-to-br from-teal-glow/10 to-transparent">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-glow">Re-check · {label}</span>
          <h2 className="mt-1 font-bold">How does your voice feel now?</h2>
          <p className="mt-0.5 text-sm text-ink-300">
            Quick 1–10 self-rating to re-anchor your level and progress curve.
          </p>
        </div>
        {!open && (
          <button className="btn-primary shrink-0 py-2" onClick={() => setOpen(true)}>
            Rate now
          </button>
        )}
      </div>

      {open && (
        <div className="mt-4 space-y-4">
          {profile.focusAreas.map((area) => {
            const meta = FOCUS_BY_KEY[area];
            const val = ratings[area] ?? profile.ratings[area] ?? 5;
            return (
              <div key={area} className="rounded-xl bg-ink-900/80 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">{meta.label}</span>
                  <span className="font-bold text-teal-glow">{val}/10</span>
                </div>
                <p className="mt-0.5 text-xs text-ink-400">{meta.ratingPrompt}</p>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={val}
                  onChange={(e) => setRatings((cur) => ({ ...cur, [area]: Number(e.target.value) }))}
                  className="mt-2 w-full"
                  aria-label={`${meta.label} re-rating`}
                />
              </div>
            );
          })}
          <div className="flex gap-2">
            <button
              className="btn-primary flex-1"
              onClick={() => {
                addCheckpoint({ week, date: new Date().toISOString(), ratings });
                track("checkpoint_saved", { week });
                setSaved(true);
              }}
            >
              Save {label} check-in
            </button>
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              Later
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
