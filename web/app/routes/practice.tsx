import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import type { Route } from "./+types/practice";
import { SignInNudge, UpgradeCard, useAccess } from "~/components/Access";
import { ExerciseVisual } from "~/components/ExerciseVisual";
import { PassageCard } from "~/components/PassageCard";
import { IconClose, IconMic, IconMute, IconNext, IconPause, IconPlay, IconPrev, IconSound } from "~/components/icons";
import { FREE_PROGRAM_WEEKS, PHASE_LABELS } from "~/lib/catalog";
import { fetchQuickRoutine, hydrateExercisesById } from "~/lib/content-api";
import { fmtDuration } from "~/lib/dates";
import { track } from "~/lib/monitoring";
import { pacerFor } from "~/lib/pacer";
import { buildOfflineQuickRoutine, STARTER_DRILLS } from "~/lib/starter-drills";
import { useStore } from "~/lib/store";
import type { Exercise, PacerStep, Routine, RoutineBlock } from "~/lib/types";
import { useProgram } from "~/lib/useProgram";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Practice timer | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

function playTone(ctx: AudioContext | null, freq: number, duration = 0.25, gainVal = 0.1) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  } catch {
    // ignore audio errors
  }
}

function computePacerState(steps: PacerStep[], elapsedSec: number) {
  const cycleSec = steps.reduce((a, s) => a + s.sec, 0);
  if (cycleSec <= 0) return { step: steps[0], stepIdx: 0, remaining: steps[0].sec, round: 1, progress: 0 };
  const round = Math.floor(elapsedSec / cycleSec) + 1;
  let rem = elapsedSec % cycleSec;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    if (rem < st.sec) {
      return {
        step: st,
        stepIdx: i,
        remaining: Math.ceil(st.sec - rem),
        round,
        progress: rem / st.sec,
      };
    }
    rem -= st.sec;
  }
  return { step: steps[0], stepIdx: 0, remaining: steps[0].sec, round, progress: 0 };
}

export default function Practice() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const type = params.get("type") ?? "quick";
  const minParam = Number(params.get("min") ?? "5");
  const dayParam = Number(params.get("day") ?? "1");
  const customId = params.get("id");

  const profile = useStore((s) => s.profile);
  const customRoutines = useStore((s) => s.customRoutines);
  const vocab = useStore((s) => s.vocab);
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const logSession = useStore((s) => s.logSession);
  const bumpVocab = useStore((s) => s.bumpVocab);
  const program = useProgram();
  const { pro, signedIn } = useAccess();

  const quickMinutes: 5 | 7 = minParam === 7 ? 7 : 5;
  const [quickRoutine, setQuickRoutine] = useState<Routine>(() => buildOfflineQuickRoutine(quickMinutes));
  const [hydratedMap, setHydratedMap] = useState<Record<string, Exercise>>({});

  // Fetch quick routine from backend (falls back seamlessly to starter-drills offline)
  useEffect(() => {
    if (type !== "quick") return;
    let cancelled = false;
    fetchQuickRoutine(quickMinutes, profile?.language ?? "both", profile?.safetyFlags ?? [], !!prefs.quietMode).then((r) => {
      if (!cancelled) setQuickRoutine(r);
    });
    return () => {
      cancelled = true;
    };
  }, [type, quickMinutes, profile?.language, profile?.safetyFlags, prefs.quietMode]);

  // Hydrate exercise details for custom routines from backend
  useEffect(() => {
    if (type !== "custom" || !customId) return;
    const found = customRoutines.find((x) => x.id === customId);
    if (!found) return;
    const ids = found.items.map((it) => it.exerciseId).filter((x): x is string => !!x);
    if (!ids.length) return;
    let cancelled = false;
    hydrateExercisesById(ids).then((map) => {
      if (!cancelled) setHydratedMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [type, customId, customRoutines]);

  const resolved = useMemo<{ routine: Routine | null; error?: string; locked?: boolean; loading?: boolean }>(() => {
    if (type === "quick") {
      return { routine: quickRoutine };
    }
    if (type === "program") {
      if (!program) return { routine: null, error: "no_profile" };
      if (!pro && program.profile.programWeek > FREE_PROGRAM_WEEKS) return { routine: null, locked: true };
      if (program.loading && program.plan.length === 0) return { routine: null, loading: true };
      const r = program.plan[Math.max(0, Math.min(program.plan.length - 1, dayParam - 1))];
      return { routine: r ?? null, error: r ? undefined : "not_found" };
    }
    if (type === "custom") {
      const found = customRoutines.find((x) => x.id === customId);
      if (!found) return { routine: null, error: "not_found" };
      const blocks: RoutineBlock[] = found.items.map((it) => {
        const ex = it.exerciseId ? hydratedMap[it.exerciseId] ?? STARTER_DRILLS[it.exerciseId] : undefined;
        return {
          key: it.key,
          exerciseId: it.exerciseId,
          title: it.title || ex?.name || "Custom drill",
          subtitle: ex?.hindi_name,
          phase: ex?.routine_phase,
          durationSec: Math.max(15, it.durationSec),
          pacer: it.exerciseId ? pacerFor(it.exerciseId, { nadiRatio: [4, 0, 8], aakarTargetSec: [15, 20] }) : null,
          note: it.note,
          vocabIds: it.vocabIds,
          exercise: ex ?? null,
          passage: null,
        };
      });
      return {
        routine: {
          kind: "custom",
          refId: found.id,
          title: found.name,
          totalSec: blocks.reduce((a, b) => a + b.durationSec, 0),
          blocks,
        },
      };
    }
    return { routine: null, error: "not_found" };
  }, [type, quickRoutine, dayParam, customId, customRoutines, hydratedMap, program, pro]);

  if (resolved.locked) {
    return (
      <div className="mx-auto max-w-lg p-4 pt-12">
        <UpgradeCard reason={`Your ${FREE_PROGRAM_WEEKS} free weeks are complete. Go Pro to continue your weekly progression.`} />
        <Link to="/app" className="btn-quiet mt-4 w-full">Back to Today</Link>
      </div>
    );
  }

  if (resolved.loading) {
    return (
      <div className="mx-auto max-w-lg p-6 pt-24 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-saffron-500 border-t-transparent" />
        <p className="mt-4 text-sm text-ink-300">Loading your routine…</p>
      </div>
    );
  }

  if (!resolved.routine) {
    return (
      <div className="mx-auto max-w-lg p-6 pt-20 text-center">
        <h1 className="text-xl font-bold">{resolved.error === "no_profile" ? "Create your routine first" : "Routine not found"}</h1>
        <p className="mt-2 text-sm text-ink-300">
          {resolved.error === "no_profile" ? "Answer 4 quick questions or try a free 5-minute warm-up." : "This routine may have been removed."}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link to={resolved.error === "no_profile" ? "/start" : "/routines"} className="btn-primary">
            {resolved.error === "no_profile" ? "Build my routine" : "View routines"}
          </Link>
          <Link to="/practice?type=quick&min=5" className="btn-ghost">Try 5-min warm-up</Link>
        </div>
      </div>
    );
  }

  return (
    <RoutinePlayer
      routine={resolved.routine}
      vocab={vocab}
      prefs={prefs}
      setPrefs={setPrefs}
      signedIn={signedIn}
      programWeek={resolved.routine.kind === "program" ? profile?.programWeek ?? 1 : null}
      onLog={logSession}
      onBumpVocab={bumpVocab}
      onExit={() => navigate("/app")}
    />
  );
}

interface PlayerProps {
  routine: Routine;
  vocab: ReturnType<typeof useStore.getState>["vocab"];
  prefs: ReturnType<typeof useStore.getState>["prefs"];
  setPrefs: ReturnType<typeof useStore.getState>["setPrefs"];
  signedIn: boolean;
  programWeek: number | null;
  onLog: ReturnType<typeof useStore.getState>["logSession"];
  onBumpVocab: ReturnType<typeof useStore.getState>["bumpVocab"];
  onExit: () => void;
}

function RoutinePlayer({ routine, vocab, prefs, setPrefs, signedIn, programWeek, onLog, onBumpVocab, onExit }: PlayerProps) {
  const [blockIdx, setBlockIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [elapsedInBlock, setElapsedInBlock] = useState(0);
  const [totalPractisedSec, setTotalPractisedSec] = useState(0);
  const [extraSec, setExtraSec] = useState(0);
  const [done, setDone] = useState(false);
  const [fatigue, setFatigue] = useState<number>(2);
  const [savedFatigue, setSavedFatigue] = useState(false);

  // Recording state (client-only, in-memory)
  const [recording, setRecording] = useState(false);
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const [recErr, setRecErr] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const wakeRef = useRef<WakeLockSentinel | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const lastStepKeyRef = useRef<string>("");
  const startedAtRef = useRef<string>(new Date().toISOString());
  const loggedRef = useRef(false);

  const safeIdx = Math.min(blockIdx, Math.max(0, routine.blocks.length - 1));
  const block = routine.blocks[safeIdx];
  const exercise = block?.exercise ?? (block?.exerciseId ? STARTER_DRILLS[block.exerciseId] : undefined);
  const passage = block?.passage ?? undefined;
  const targetSec = (block?.durationSec ?? 60) + extraSec;
  const remainingSec = Math.max(0, targetSec - elapsedInBlock);
  const attachedVocab = useMemo(
    () => (block?.vocabIds ?? []).map((id) => vocab.find((v) => v.id === id)).filter((x): x is NonNullable<typeof x> => !!x),
    [block?.vocabIds, vocab],
  );

  // Reset recording URL when changing drill
  useEffect(() => {
    setRecUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setRecErr(null);
    return () => {
      if (mediaRef.current && mediaRef.current.state !== "inactive") {
        mediaRef.current.stop();
        mediaRef.current.stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [blockIdx]);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {});
      wakeRef.current?.release().catch(() => {});
    };
  }, []);

  const ensureAudio = () => {
    if (!audioCtxRef.current && typeof window !== "undefined") {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) audioCtxRef.current = new AC();
    }
    if (audioCtxRef.current?.state === "suspended") audioCtxRef.current.resume().catch(() => {});
  };

  // Wake Lock while playing
  useEffect(() => {
    if (!playing || done) {
      wakeRef.current?.release().catch(() => {});
      wakeRef.current = null;
      return;
    }
    let active = true;
    const req = async () => {
      try {
        if ("wakeLock" in navigator && active) {
          wakeRef.current = await navigator.wakeLock.request("screen");
        }
      } catch {
        // unsupported or denied
      }
    };
    req();
    const onVis = () => {
      if (document.visibilityState === "visible" && playing) req();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVis);
      wakeRef.current?.release().catch(() => {});
      wakeRef.current = null;
    };
  }, [playing, done]);

  const finishRoutine = (completed: boolean, practicedOverride?: number) => {
    setPlaying(false);
    setDone(true);
    if (!loggedRef.current) {
      loggedRef.current = true;
      const practiced = Math.max(10, Math.round(practicedOverride ?? totalPractisedSec));
      onLog({
        startedAt: startedAtRef.current,
        endedAt: new Date().toISOString(),
        durationSec: practiced,
        kind: routine.kind,
        refId: routine.refId,
        title: routine.title,
        programWeek,
        exerciseIds: routine.blocks.map((b) => b.exerciseId).filter((x): x is string => !!x),
        completed,
      });
      const allVocab = routine.blocks.flatMap((b) => b.vocabIds ?? []);
      if (allVocab.length) onBumpVocab([...new Set(allVocab)]);
      track("session_complete", { kind: routine.kind, completed, duration_sec: practiced });
    }
  };

  // Accurate wall-clock delta timer
  useEffect(() => {
    if (!playing || done) {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - (lastTickRef.current ?? now)) / 1000;
      lastTickRef.current = now;
      if (dt <= 0) return;

      setTotalPractisedSec((p) => p + dt);
      setElapsedInBlock((prev) => {
        const next = prev + dt;
        if (next >= targetSec) {
          if (prefs.sound) playTone(audioCtxRef.current, 660, 0.45, 0.14);
          if (prefs.vibrate) navigator.vibrate?.([80, 60, 80]);
          if (blockIdx + 1 < routine.blocks.length) {
            setBlockIdx((i) => i + 1);
            setExtraSec(0);
            lastStepKeyRef.current = "";
            return 0;
          } else {
            finishRoutine(true, totalPractisedSec + dt);
            return targetSec;
          }
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, done, blockIdx, targetSec, prefs.sound, prefs.vibrate, routine.blocks.length]);

  // Breath pacer transition cues
  const pacerState = block?.pacer?.length ? computePacerState(block.pacer, elapsedInBlock) : null;
  useEffect(() => {
    if (!playing || !pacerState) return;
    const key = `${blockIdx}-${pacerState.round}-${pacerState.stepIdx}`;
    if (key !== lastStepKeyRef.current) {
      lastStepKeyRef.current = key;
      if (prefs.sound) {
        const freq = pacerState.step.kind === "in" ? 396 : pacerState.step.kind === "hold" ? 440 : pacerState.step.kind === "voice" ? 528 : 330;
        playTone(audioCtxRef.current, freq, 0.22, 0.08);
      }
      if (prefs.vibrate) navigator.vibrate?.(30);
    }
  }, [playing, pacerState, blockIdx, prefs.sound, prefs.vibrate]);

  const toggleRecord = async () => {
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      setRecording(false);
      return;
    }
    setRecErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecErr("Mic recording isn't supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        setRecUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setRecErr("Microphone permission denied.");
    }
  };

  if (done) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4 py-8">
        <div className="card text-center">
          <div className="text-4xl">🎉</div>
          <h1 className="mt-2 text-2xl font-bold">Session logged!</h1>
          <p className="mt-1 text-sm text-ink-300">
            {routine.title} · {fmtDuration(totalPractisedSec)} practised
          </p>

          {!savedFatigue ? (
            <div className="mt-5 rounded-xl bg-ink-800 p-4 text-left">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">Throat fatigue right now?</span>
                <span className="font-bold text-saffron-300">{fatigue}/10</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={fatigue}
                onChange={(e) => setFatigue(Number(e.target.value))}
                className="mt-2 w-full"
              />
              <div className="flex justify-between text-[10px] text-ink-400">
                <span>0 · Fresh &amp; easy</span>
                <span>10 · Strained</span>
              </div>
              {fatigue >= 6 && (
                <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  <b>Vocal care note:</b> Never whisper to “rest” a tired voice. Use gentle SOVT (straw phonation / lip trills)
                  or full vocal silence plus room-temperature water. If hoarseness lasts &gt;2 weeks, consult an ENT or SLP.
                </p>
              )}
              <button
                className="btn-ghost mt-3 w-full py-2 text-xs"
                onClick={() => {
                  const st = useStore.getState();
                  if (st.sessions.length) {
                    const last = st.sessions[st.sessions.length - 1];
                    useStore.setState({
                      sessions: [...st.sessions.slice(0, -1), { ...last, fatigue }],
                    });
                    st.enqueue({ t: "session", id: last.id });
                  }
                  setSavedFatigue(true);
                }}
              >
                Save check-in
              </button>
            </div>
          ) : (
            <p className="mt-4 text-xs text-teal-glow">Fatigue check-in saved ({fatigue}/10).</p>
          )}

          <div className="mt-6 flex flex-col gap-2">
            <Link to="/app" className="btn-primary w-full">Back to Today</Link>
            <Link to="/progress" className="btn-ghost w-full">View progress &amp; calendar</Link>
          </div>
        </div>
        {!signedIn && <SignInNudge title="Keep this streak safe" />}
      </div>
    );
  }

  const pacerScale =
    pacerState?.step.kind === "in"
      ? 0.65 + 0.35 * pacerState.progress
      : pacerState?.step.kind === "out"
        ? 1.0 - 0.35 * pacerState.progress
        : pacerState?.step.kind === "hold"
          ? 1.0
          : pacerState?.step.kind === "voice"
            ? 0.88 + 0.08 * Math.sin(pacerState.progress * Math.PI * 2)
            : 0.65;

  const pacerBorder =
    pacerState?.step.kind === "in"
      ? "border-teal-glow bg-teal-glow/15 shadow-[0_0_40px_rgba(45,212,191,0.28)]"
      : pacerState?.step.kind === "hold"
        ? "border-saffron-400 bg-saffron-500/15 shadow-[0_0_40px_rgba(245,158,11,0.25)]"
        : pacerState?.step.kind === "voice"
          ? "border-lotus-400 bg-lotus-400/15 shadow-[0_0_40px_rgba(244,114,182,0.28)]"
          : "border-ink-600 bg-ink-800/60";

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-ink-950">
      {/* Header */}
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-ink-800 bg-ink-950/90 px-4 py-3 backdrop-blur">
        <button aria-label="Exit player" className="text-ink-300 hover:text-ink-100" onClick={onExit}>
          <IconClose />
        </button>
        <div className="text-center">
          <div className="text-xs font-semibold text-saffron-300">
            Drill {safeIdx + 1} of {routine.blocks.length}
            {block.phase ? ` · ${PHASE_LABELS[block.phase]}` : ""}
          </div>
          <div className="max-w-[200px] truncate text-[11px] text-ink-400">{routine.title}</div>
        </div>
        <div className="flex items-center gap-1">
          {passage && passage.language === "Hindi (P0)" && (
            <button
              className="rounded-lg border border-ink-600 px-2 py-1 text-[11px] font-semibold text-ink-300"
              onClick={() => setPrefs({ script: prefs.script === "devanagari" ? "romanized" : "devanagari" })}
              title="Toggle Devanagari / Roman script"
            >
              {prefs.script === "devanagari" ? "ABC" : "अ"}
            </button>
          )}
          <button
            aria-label={prefs.sound ? "Mute sound cues" : "Enable sound cues"}
            className="rounded-lg p-1.5 text-ink-300 hover:text-ink-100"
            onClick={() => setPrefs({ sound: !prefs.sound })}
          >
            {prefs.sound ? <IconSound width={18} height={18} /> : <IconMute width={18} height={18} />}
          </button>
        </div>
      </header>

      {/* Progress strip */}
      <div className="flex gap-1 px-4 pt-2">
        {routine.blocks.map((b, i) => (
          <div key={b.key} className="h-1 flex-1 overflow-hidden rounded-full bg-ink-800">
            <div
              className="h-full bg-saffron-500 transition-all"
              style={{ width: i < safeIdx ? "100%" : i === safeIdx ? `${Math.min(100, (elapsedInBlock / targetSec) * 100)}%` : "0%" }}
            />
          </div>
        ))}
      </div>

      {/* Main content */}
      <main className="flex-1 space-y-4 px-4 py-4 pb-36">
        <div className="text-center">
          <h1 className="text-xl font-bold leading-snug">{block.title}</h1>
          {block.subtitle && <p className="deva mt-0.5 text-sm text-ink-400">{block.subtitle}</p>}
          {block.note && <p className="mt-1 text-xs font-medium text-saffron-300">{block.note}</p>}
        </div>

        {/* Animated SVG Visual Guide & MP3 Audio Reference */}
        <ExerciseVisual
          exerciseId={block.exerciseId}
          phase={block.phase}
          pacerStep={playing ? pacerState?.step ?? null : null}
          compact
        />

        {/* Breath Pacer OR Standard Countdown */}
        {pacerState ? (
          <div className="flex flex-col items-center py-2">
            <div className="relative grid h-48 w-48 place-items-center">
              <div
                className={`absolute inset-0 rounded-full border-2 transition-transform duration-300 ease-linear ${pacerBorder}`}
                style={{ transform: `scale(${pacerScale})` }}
              />
              <div className="relative z-10 px-4 text-center">
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-300">Round {pacerState.round}</div>
                <div className="mt-1 text-5xl font-extrabold tabular-nums">{pacerState.remaining}</div>
                <div className="mt-1 text-xs font-semibold text-saffron-300">{pacerState.step.label}</div>
              </div>
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs text-ink-400">
              <span>Drill left: <b className="tabular-nums text-ink-200">{fmtDuration(remainingSec)}</b></span>
              <button className="rounded-full border border-ink-600 px-2.5 py-0.5 text-[11px] hover:border-ink-400" onClick={() => setExtraSec((x) => x + 30)}>
                +30s
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-3">
            <div className="grid h-40 w-40 place-items-center rounded-full border-4 border-ink-700 bg-ink-900">
              <div className="text-center">
                <div className="text-4xl font-extrabold tabular-nums">{fmtDuration(remainingSec)}</div>
                <div className="mt-1 text-xs text-ink-400">of {fmtDuration(targetSec)}</div>
              </div>
            </div>
            <button className="mt-3 rounded-full border border-ink-600 px-3 py-1 text-xs text-ink-300 hover:border-ink-400" onClick={() => setExtraSec((x) => x + 30)}>
              +30s
            </button>
          </div>
        )}

        {/* Passage teleprompter */}
        {passage && <PassageCard passage={passage} script={prefs.script} />}

        {/* Attached personal vocab/twisters/passages */}
        {attachedVocab.length > 0 && (
          <div className="space-y-2">
            {attachedVocab.map((v) => (
              <div key={v.id} className="rounded-2xl border border-teal-glow/30 bg-teal-glow/5 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-glow">
                  {v.kind} · {v.language}
                </div>
                <p className={`mt-1 text-base leading-relaxed ${v.language === "hindi" ? "deva" : ""}`}>{v.text}</p>
                {v.notes && <p className="mt-1 text-xs text-ink-400">{v.notes}</p>}
              </div>
            ))}
          </div>
        )}

        {/* Exercise details & safety */}
        {exercise && (
          <div className="space-y-3">
            <div className="card space-y-2 text-sm">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-ink-400">How to do it</span>
                <p className="mt-1 leading-relaxed text-ink-200">{exercise.instructions}</p>
              </div>
              {exercise.exact_drill_text_or_ratios && (
                <div className="rounded-xl bg-ink-800 p-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-saffron-300">Drill text / ratio</span>
                  <p className="deva mt-1 text-sm leading-relaxed text-ink-100">{exercise.exact_drill_text_or_ratios}</p>
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200/90">
              <b>Safety &amp; form:</b> {exercise.common_mistakes_and_safety}
            </div>
          </div>
        )}

        {/* Self-audit local mic recording */}
        <div className="card flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">
            <IconMic width={18} height={18} className={recording ? "animate-pulse text-red-400" : "text-ink-400"} />
            <span>{recording ? "Recording locally…" : "Quick self-check recording"}</span>
          </div>
          <button
            className={`btn py-2 text-xs ${recording ? "bg-red-500 text-white" : "btn-ghost"}`}
            onClick={toggleRecord}
          >
            {recording ? "Stop" : "Record"}
          </button>
          {recErr && <p className="w-full text-xs text-red-400">{recErr}</p>}
          {recUrl && <audio src={recUrl} controls className="mt-2 h-9 w-full" />}
          <p className="w-full text-[10px] text-ink-400">Audio stays in this browser tab only and is never uploaded.</p>
        </div>

        {totalPractisedSec >= 60 && (
          <button className="btn-quiet w-full text-xs" onClick={() => finishRoutine(false)}>
            Finish &amp; log session early ({fmtDuration(totalPractisedSec)})
          </button>
        )}
      </main>

      {/* Bottom Controls */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-center gap-6">
          <button
            className="btn-ghost h-12 w-12 rounded-full p-0"
            disabled={safeIdx === 0}
            aria-label="Previous drill"
            onClick={() => {
              setBlockIdx((i) => Math.max(0, i - 1));
              setElapsedInBlock(0);
              setExtraSec(0);
              lastStepKeyRef.current = "";
            }}
          >
            <IconPrev />
          </button>

          <button
            className="grid h-16 w-16 place-items-center rounded-full bg-saffron-500 text-ink-950 shadow-lg shadow-saffron-500/30 active:scale-95"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => {
              ensureAudio();
              setPlaying((p) => !p);
            }}
          >
            {playing ? <IconPause width={28} height={28} /> : <IconPlay width={28} height={28} />}
          </button>

          <button
            className="btn-ghost h-12 w-12 rounded-full p-0"
            aria-label={safeIdx + 1 < routine.blocks.length ? "Next drill" : "Finish"}
            onClick={() => {
              if (safeIdx + 1 < routine.blocks.length) {
                setBlockIdx((i) => i + 1);
                setElapsedInBlock(0);
                setExtraSec(0);
                lastStepKeyRef.current = "";
              } else {
                finishRoutine(true);
              }
            }}
          >
            <IconNext />
          </button>
        </div>
      </div>
    </div>
  );
}
