import { useEffect, useMemo, useRef, useState } from "react";
import { IconMic } from "./icons";
import { analyzeAudioBlob } from "~/lib/dsp";
import { daysBetween, uid, ymd } from "~/lib/dates";
import { deleteMilestone, listMilestones, saveMilestone, type VoiceMilestone } from "~/lib/recordings-db";
import { useStore } from "~/lib/store";

/**
 * Local-only Before / After Voice Progress Journal (IndexedDB).
 * Lets users save Day 1, Day 14, Day 30, Day 60, Day 90 voice snapshots and hear
 * side-by-side transformation with measured Pitch (Hz) & Sustain deltas.
 */
export function VoiceJournal() {
  const profile = useStore((s) => s.profile);
  const [items, setItems] = useState<VoiceMilestone[]>([]);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const dayNumber = profile ? Math.max(1, daysBetween(profile.programStartDate, ymd()) + 1) : 1;

  useEffect(() => {
    listMilestones().then(setItems);
  }, []);

  const urls = useMemo(() => {
    const m: Record<string, string> = {};
    for (const it of items) {
      if (typeof URL !== "undefined" && it.blob) {
        m[it.id] = URL.createObjectURL(it.blob);
      }
    }
    return m;
  }, [items]);

  useEffect(() => {
    return () => {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [urls]);

  const persistAudioBlob = async (blob: Blob) => {
    setBusy(true);
    setErr(null);
    try {
      const m = await analyzeAudioBlob(blob, 0);
      const item: VoiceMilestone = {
        id: uid(),
        label: label.trim() || (items.length === 0 ? `Day ${dayNumber} Baseline` : `Day ${dayNumber} Check-in`),
        dayNumber,
        createdAt: new Date().toISOString(),
        durationSec: m.duration_sec,
        pitchMedianHz: m.pitch_median_hz,
        kharajFloorHz: m.kharaj_floor_hz,
        longestSustainSec: m.longest_sustain_sec,
        mimeType: blob.type || "audio/webm",
        blob,
      };
      await saveMilestone(item);
      setLabel("");
      setItems(await listMilestones());
    } catch (e) {
      setErr((e as Error).message || "Could not analyze audio.");
    } finally {
      setBusy(false);
    }
  };

  const toggleRecord = async () => {
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      setRecording(false);
      return;
    }
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErr("Live mic recording is unavailable in this browser — you can upload a short WAV/MP3 clip instead.");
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
        stream.getTracks().forEach((t) => t.stop());
        void persistAudioBlob(blob);
      };
      mediaRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setErr("Microphone permission denied. You can upload an audio clip instead.");
    }
  };

  const baseline = items[0] ?? null;
  const latest = items.length >= 2 ? items[items.length - 1] : null;
  const pitchDiff =
    baseline?.pitchMedianHz && latest?.pitchMedianHz
      ? Math.round((latest.pitchMedianHz - baseline.pitchMedianHz) * 10) / 10
      : null;
  const sustainDiff =
    baseline && latest ? Math.round((latest.longestSustainSec - baseline.longestSustainSec) * 10) / 10 : null;

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Before &amp; After Voice Journal</h3>
          <p className="text-xs text-ink-400">
            Save a 15–20s clip on Day 1, Day 14 &amp; Day 30 to hear your real vocal progress. Stored 100% on your device.
          </p>
        </div>
        <span className="chip border-teal-glow/30 text-teal-glow">Local-only</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          className="input flex-1 text-xs"
          placeholder={items.length === 0 ? `Day ${dayNumber} Baseline` : `Day ${dayNumber} Check-in`}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          type="button"
          disabled={busy}
          onClick={toggleRecord}
          className={`btn px-3 py-2 text-xs ${recording ? "bg-red-500 text-white" : "btn-primary"}`}
        >
          <IconMic width={14} height={14} className={recording ? "animate-pulse" : ""} />
          {recording ? "Stop & save" : busy ? "Analyzing…" : "Record clip"}
        </button>
        <label className="btn-ghost cursor-pointer px-3 py-2 text-xs">
          Upload clip
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void persistAudioBlob(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {err && <p className="text-xs text-red-400">{err}</p>}

      {baseline && latest && (
        <div className="rounded-xl border border-teal-glow/30 bg-teal-glow/5 p-3 text-xs">
          <div className="font-bold uppercase tracking-wider text-teal-glow">
            Transformation: {baseline.label} → {latest.label}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-4 text-ink-200">
            {pitchDiff !== null && (
              <span>
                Median pitch: <b>{pitchDiff > 0 ? `+${pitchDiff}` : pitchDiff} Hz</b>{" "}
                ({baseline.pitchMedianHz} → {latest.pitchMedianHz} Hz)
              </span>
            )}
            {sustainDiff !== null && (
              <span>
                Longest sustain: <b>{sustainDiff >= 0 ? `+${sustainDiff}` : sustainDiff}s</b>
              </span>
            )}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-xl bg-ink-800/70 p-3 text-xs text-ink-400">
          No voice snapshots saved yet. Record a quick baseline today reading 2 lines of Hindi or English — you'll love hearing the difference on Day 14.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.id} className="rounded-xl bg-ink-800/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{it.label}</div>
                  <div className="text-[11px] text-ink-400">
                    {new Date(it.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })} · {it.durationSec.toFixed(1)}s
                    {it.pitchMedianHz ? ` · Pitch ${it.pitchMedianHz} Hz` : ""}
                    {it.kharajFloorHz ? ` · Floor ${it.kharajFloorHz} Hz` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  className="text-xs text-ink-400 hover:text-red-400"
                  onClick={async () => {
                    await deleteMilestone(it.id);
                    setItems(await listMilestones());
                  }}
                >
                  Delete
                </button>
              </div>
              {urls[it.id] && <audio src={urls[it.id]} controls className="mt-2 h-8 w-full" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
