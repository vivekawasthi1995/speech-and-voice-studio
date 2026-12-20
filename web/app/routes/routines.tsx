import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/routines";
import { UpgradeCard, useAccess } from "~/components/Access";
import { IconPlay, IconPlus, IconTrash } from "~/components/icons";
import { Section } from "~/components/ui";
import { fmtMinutes, uid } from "~/lib/dates";
import { useStore } from "~/lib/store";
import type { CustomRoutineItem } from "~/lib/types";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Custom routines | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

const PRESETS: { name: string; desc: string; items: Omit<CustomRoutineItem, "key">[] }[] = [
  {
    name: "3-Min Pre-Audition Drill",
    desc: "Fast jaw release, lip trill & crisp diction before walking into the room.",
    items: [
      { exerciseId: "REL-04", title: "Yawn-Sigh Laryngeal De-constriction", durationSec: 45 },
      { exerciseId: "STM-04", title: "Lip Trill Siren Endurance Flow", durationSec: 60 },
      { exerciseId: "ART-10", title: "Slow-Motion Over-Articulation Reading", durationSec: 75 },
    ],
  },
  {
    name: "12-Min Daily Core",
    desc: "Calm Nadi Shodhana, resonance hum, pitch reset and articulation.",
    items: [
      { exerciseId: "PRN-01", title: "Nadi Shodhana / Anulom Vilom (Beginner, No Retention)", durationSec: 180 },
      { exerciseId: "REL-04", title: "Yawn-Sigh Laryngeal De-constriction", durationSec: 90 },
      { exerciseId: "PRN-03", title: "Bhramari Pranayama (Humming Bee Breath)", durationSec: 150 },
      { exerciseId: "PIT-06", title: "'Um-Hum' Comfortable Speaking Pitch Reset", durationSec: 90 },
      { exerciseId: "ART-06", title: "Hindi Tongue Twisters (Speed-Clarity Ladder)", durationSec: 210 },
    ],
  },
  {
    name: "45-Min Deep Studio",
    desc: "Full rehearsal session covering release, breath, resonance, pitch, text & cooldown.",
    items: [
      { exerciseId: "PRN-01", title: "Nadi Shodhana / Anulom Vilom (Beginner, No Retention)", durationSec: 300 },
      { exerciseId: "REL-01", title: "Linklater Spine Roll-Down & Gravity Alignment", durationSec: 180 },
      { exerciseId: "PRN-07", title: "Dirgha Pranayama (Three-Part Complete Yogic Breath)", durationSec: 300 },
      { exerciseId: "STM-01", title: "Straw Phonation (SOVT Water-Bubbling)", durationSec: 300 },
      { exerciseId: "RES-01", title: "Omkar Sadhana (A-U-M Resonance Shift)", durationSec: 300 },
      { exerciseId: "PIT-02", title: "Meend Descending Pitch Glide", durationSec: 180 },
      { exerciseId: "ART-01", title: "Nuqta vs. Non-Nuqta Minimal-Pair Contrast", durationSec: 240 },
      { exerciseId: "ART-06", title: "Hindi Tongue Twisters (Speed-Clarity Ladder)", durationSec: 300 },
      { exerciseId: "PRO-01", title: "Balaghat (Hindi Word-Stress Shift Drill)", durationSec: 360 },
      { exerciseId: "CLD-01", title: "Post-Show Gentle Straw Off-On Cooldown", durationSec: 240 },
    ],
  },
];

export default function Routines() {
  const navigate = useNavigate();
  const customRoutines = useStore((s) => s.customRoutines);
  const saveRoutine = useStore((s) => s.saveRoutine);
  const deleteRoutine = useStore((s) => s.deleteRoutine);
  const { signedIn, pro } = useAccess();

  const atFreeLimit = !pro && customRoutines.length >= 1;

  const usePreset = (p: (typeof PRESETS)[number]) => {
    if (atFreeLimit) return;
    const saved = saveRoutine({
      name: p.name,
      items: p.items.map((it) => ({ ...it, key: uid() })),
    });
    navigate(`/routines/${saved.id}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">My routines</h1>
          <p className="text-sm text-ink-400">Build daily, long-session, or 3-min audition drills.</p>
        </div>
        <div className="flex items-center gap-1.5">
          {signedIn && pro && (
            <Link to="/exercises" className="btn-ghost py-2 text-xs">
              71 drills
            </Link>
          )}
          {!atFreeLimit && (
            <Link to="/routines/new" className="btn-primary py-2 text-xs">
              <IconPlus width={16} height={16} /> New
            </Link>
          )}
        </div>
      </div>

      {customRoutines.length === 0 ? (
        <div className="card text-center">
          <p className="text-sm text-ink-300">No custom routines yet. Create your own or pick a starter template below.</p>
          <Link to="/routines/new" className="btn-primary mt-3">
            <IconPlus width={16} height={16} /> Create custom routine
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {customRoutines.map((r) => {
            const totalSec = r.items.reduce((a, i) => a + i.durationSec, 0);
            return (
              <div key={r.id} className="card">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-bold">{r.name}</div>
                    <div className="text-xs text-ink-400">
                      {fmtMinutes(totalSec)} · {r.items.length} block{r.items.length === 1 ? "" : "s"}
                    </div>
                  </div>
                  <Link
                    to={`/practice?type=custom&id=${r.id}`}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-saffron-500 text-ink-950"
                    aria-label={`Play ${r.name}`}
                  >
                    <IconPlay width={20} height={20} />
                  </Link>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-ink-800 pt-2.5">
                  <Link to={`/routines/${r.id}`} className="btn-ghost flex-1 py-2 text-xs">
                    Edit
                  </Link>
                  <button
                    className="btn-quiet text-xs text-red-400 hover:text-red-300"
                    aria-label={`Delete ${r.name}`}
                    onClick={() => {
                      if (window.confirm(`Delete "${r.name}"?`)) deleteRoutine(r.id);
                    }}
                  >
                    <IconTrash width={16} height={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {atFreeLimit && (
        <UpgradeCard reason="Free accounts include 1 custom routine. Go Pro for unlimited daily, audition and 1-hour routines." />
      )}

      <Section title="Starter templates">
        <div className="space-y-2.5">
          {PRESETS.map((p) => {
            const total = p.items.reduce((a, i) => a + i.durationSec, 0);
            return (
              <div key={p.name} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    <p className="mt-0.5 text-xs text-ink-400">{p.desc}</p>
                    <div className="mt-1 text-[11px] text-saffron-300">{fmtMinutes(total)} · {p.items.length} drills</div>
                  </div>
                  <button
                    className="btn-ghost shrink-0 py-2 text-xs"
                    disabled={atFreeLimit}
                    onClick={() => usePreset(p)}
                  >
                    Use template
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
