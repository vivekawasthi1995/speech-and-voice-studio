import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Route } from "./+types/routine-edit";
import { UpgradeCard, useAccess } from "~/components/Access";
import { IconDown, IconLock, IconPlus, IconTrash, IconUp } from "~/components/icons";
import { PHASE_LABELS } from "~/lib/catalog";
import { fetchProCatalog } from "~/lib/content-api";
import { fmtDuration, fmtMinutes, uid } from "~/lib/dates";
import { useStore } from "~/lib/store";
import type { CustomRoutineItem, Exercise, Phase } from "~/lib/types";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Edit routine | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

export default function RoutineEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const customRoutines = useStore((s) => s.customRoutines);
  const vocab = useStore((s) => s.vocab);
  const saveRoutine = useStore((s) => s.saveRoutine);
  const { signedIn, pro } = useAccess();
  const canBrowseBank = signedIn && pro;

  const isNew = id === "new";
  const existing = !isNew ? customRoutines.find((r) => r.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? "");
  const [items, setItems] = useState<CustomRoutineItem[]>(existing?.items ?? []);
  const [showPicker, setShowPicker] = useState(false);
  const [bankExercises, setBankExercises] = useState<Exercise[]>([]);
  const [loadingBank, setLoadingBank] = useState(false);
  const [search, setSearch] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<Phase | "all">("all");
  const [customTitle, setCustomTitle] = useState("");
  const [customSec, setCustomSec] = useState(120);

  useEffect(() => {
    if (!canBrowseBank || !showPicker || bankExercises.length > 0) return;
    let cancelled = false;
    setLoadingBank(true);
    fetchProCatalog()
      .then((list) => {
        if (!cancelled) {
          setBankExercises(list);
          setLoadingBank(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingBank(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canBrowseBank, showPicker, bankExercises.length]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bankExercises.filter((e) => {
      if (phaseFilter !== "all" && e.routine_phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.hindi_name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.primary_bottleneck.toLowerCase().includes(q)
      );
    });
  }, [bankExercises, search, phaseFilter]);

  if (isNew && !pro && customRoutines.length >= 1) {
    return (
      <div className="space-y-4">
        <UpgradeCard reason="Free accounts include 1 custom routine. Go Pro for unlimited custom routines." />
        <Link to="/routines" className="btn-quiet w-full">Back to routines</Link>
      </div>
    );
  }

  if (!isNew && !existing) {
    return (
      <div className="card text-center">
        <p className="text-sm text-ink-300">Routine not found.</p>
        <Link to="/routines" className="btn-primary mt-3">Back to routines</Link>
      </div>
    );
  }

  const totalSec = items.reduce((a, i) => a + i.durationSec, 0);

  const move = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    const [el] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, el);
    setItems(copy);
  };

  const adjustSec = (idx: number, delta: number) => {
    setItems((cur) =>
      cur.map((it, i) => (i === idx ? { ...it, durationSec: Math.max(30, Math.min(1800, it.durationSec + delta)) } : it)),
    );
  };

  const toggleVocab = (idx: number, vId: string) => {
    setItems((cur) =>
      cur.map((it, i) => {
        if (i !== idx) return it;
        const curr = it.vocabIds ?? [];
        return { ...it, vocabIds: curr.includes(vId) ? curr.filter((x) => x !== vId) : [...curr, vId] };
      }),
    );
  };

  const addExercise = (ex: Exercise) => {
    setItems((cur) => [
      ...cur,
      {
        key: uid(),
        exerciseId: ex.id,
        title: ex.name,
        durationSec: Math.max(60, Math.min(300, ex.recommended_duration_min * 60)),
      },
    ]);
    setShowPicker(false);
  };

  const addCustomBlock = () => {
    const t = customTitle.trim();
    if (!t) return;
    setItems((cur) => [
      ...cur,
      { key: uid(), exerciseId: null, title: t, durationSec: Math.max(30, Math.min(1800, customSec)) },
    ]);
    setCustomTitle("");
    setCustomSec(120);
  };

  const onSave = () => {
    if (!name.trim() || items.length === 0) return;
    saveRoutine({ id: existing?.id, name: name.trim(), items });
    navigate("/routines");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{isNew ? "New routine" : "Edit routine"}</h1>
        <span className="chip">{fmtMinutes(totalSec)} total</span>
      </div>

      <div>
        <label className="text-xs font-semibold text-ink-300">Routine name</label>
        <input
          className="input mt-1"
          placeholder="e.g. 3-Min Pre-Audition Drill"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      {/* Items list */}
      <div className="space-y-2.5">
        {items.map((it, idx) => (
          <div key={it.key} className="card space-y-2">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-xs text-ink-400">#{idx + 1} {it.exerciseId ? `· ${it.exerciseId}` : "· Custom"}</div>
                <div className="font-semibold">{it.title}</div>
              </div>
              <div className="flex items-center gap-1">
                <button className="p-1 text-ink-400 hover:text-ink-100" aria-label="Move up" disabled={idx === 0} onClick={() => move(idx, -1)}>
                  <IconUp width={16} height={16} />
                </button>
                <button className="p-1 text-ink-400 hover:text-ink-100" aria-label="Move down" disabled={idx === items.length - 1} onClick={() => move(idx, 1)}>
                  <IconDown width={16} height={16} />
                </button>
                <button className="p-1 text-red-400 hover:text-red-300" aria-label="Remove block" onClick={() => setItems((cur) => cur.filter((_, i) => i !== idx))}>
                  <IconTrash width={16} height={16} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-400">Timer:</span>
              <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => adjustSec(idx, -30)}>-30s</button>
              <span className="w-14 text-center text-sm font-bold tabular-nums">{fmtDuration(it.durationSec)}</span>
              <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => adjustSec(idx, 30)}>+30s</button>
            </div>

            <input
              className="input py-1.5 text-xs"
              placeholder="Optional cue / note"
              value={it.note ?? ""}
              onChange={(e) => setItems((cur) => cur.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x)))}
            />

            {vocab.length > 0 && (
              <div className="pt-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Attach from My bank</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {vocab.map((v) => {
                    const active = it.vocabIds?.includes(v.id) ?? false;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => toggleVocab(idx, v.id)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                          active ? "border-teal-glow bg-teal-glow/15 text-teal-glow" : "border-ink-700 text-ink-400"
                        }`}
                      >
                        {v.text.slice(0, 22)}{v.text.length > 22 ? "…" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add buttons */}
      <div className="grid grid-cols-1 gap-2">
        {canBrowseBank ? (
          <button className="btn-ghost w-full" onClick={() => setShowPicker((v) => !v)}>
            <IconPlus width={16} height={16} /> Add exercise from bank (71 drills)
          </button>
        ) : (
          <div className="card flex items-center justify-between gap-3 border-saffron-500/30 bg-saffron-500/5 text-xs">
            <div className="flex items-center gap-2 text-ink-300">
              <IconLock width={15} height={15} className="shrink-0 text-saffron-300" />
              <span>Browsing the 71-exercise bank requires a Pro subscription. You can still add custom timed blocks below.</span>
            </div>
            <Link to="/account" className="btn-primary shrink-0 px-3 py-1.5 text-xs">Go Pro</Link>
          </div>
        )}

        {canBrowseBank && showPicker && (
          <div className="card space-y-2 border-saffron-500/30">
            <input
              className="input py-2 text-sm"
              placeholder="Search by name, Hindi, or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex flex-wrap gap-1">
              <button
                className={`rounded-full border px-2.5 py-0.5 text-[11px] ${phaseFilter === "all" ? "border-saffron-500 text-saffron-300" : "border-ink-700 text-ink-400"}`}
                onClick={() => setPhaseFilter("all")}
              >
                All
              </button>
              {Object.entries(PHASE_LABELS).map(([k, lbl]) => (
                <button
                  key={k}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] ${phaseFilter === k ? "border-saffron-500 text-saffron-300" : "border-ink-700 text-ink-400"}`}
                  onClick={() => setPhaseFilter(k as Phase)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="max-h-60 space-y-1.5 overflow-y-auto pt-1">
              {loadingBank ? (
                <p className="py-4 text-center text-xs text-ink-400">Loading 71 drills from backend…</p>
              ) : (
                filteredExercises.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => addExercise(e)}
                    className="w-full rounded-xl bg-ink-800 p-2.5 text-left text-xs hover:bg-ink-700"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{e.name}</span>
                      <span className="text-ink-400">{e.recommended_duration_min}m</span>
                    </div>
                    <div className="deva text-[11px] text-ink-400">{e.hindi_name} · {e.difficulty}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Free-form custom block */}
        <div className="card space-y-2">
          <div className="text-xs font-semibold text-ink-300">Add custom timed block (monologue / audition script)</div>
          <div className="flex gap-2">
            <input
              className="input py-2 text-sm"
              placeholder="e.g. Audition scene reading"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
            <input
              type="number"
              min={30}
              max={1800}
              step={15}
              className="input w-24 py-2 text-sm"
              value={customSec}
              onChange={(e) => setCustomSec(Number(e.target.value))}
              aria-label="Duration in seconds"
            />
          </div>
          <button className="btn-ghost w-full py-2 text-xs" disabled={!customTitle.trim()} onClick={addCustomBlock}>
            Add block ({fmtDuration(customSec)})
          </button>
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <button className="btn-primary flex-1" disabled={!name.trim() || items.length === 0} onClick={onSave}>
          Save routine
        </button>
        <Link to="/routines" className="btn-ghost">Cancel</Link>
      </div>
    </div>
  );
}
