import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/vocab";
import { UpgradeCard, useAccess } from "~/components/Access";
import { IconClose, IconMic, IconPause, IconPlay, IconPlus, IconTrash } from "~/components/icons";
import { fmtDuration } from "~/lib/dates";
import { useStore } from "~/lib/store";
import type { VocabItem, VocabKind } from "~/lib/types";

export function meta({}: Route.MetaArgs) {
  return [{ title: "My bank — words, twisters & passages | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

const STARTERS: { kind: VocabKind; language: "hindi" | "english"; text: string; notes: string }[] = [
  { kind: "word", language: "hindi", text: "क़लम / कलम · ज़रा / जरा · फ़न / फन · ख़ास / खास", notes: "Nuqta minimal-pair clarity" },
  { kind: "twister", language: "hindi", text: "शाम को शांत श्रोता ने शुद्ध संस्कृत शब्द सुने।", notes: "श-ष-स sibilant separation" },
  { kind: "twister", language: "english", text: "Unique New York, you know you need unique New York.", notes: "Crisp final /k/ and jaw agility" },
  { kind: "twister", language: "hindi", text: "कच्चा पापड़, पक्का पापड़ — धीमे से तेज़, बिना उलझे।", notes: "Speed-clarity ladder" },
];

export default function Vocab() {
  const vocab = useStore((s) => s.vocab);
  const saveVocab = useStore((s) => s.saveVocab);
  const deleteVocab = useStore((s) => s.deleteVocab);
  const bumpVocab = useStore((s) => s.bumpVocab);
  const logSession = useStore((s) => s.logSession);
  const { pro } = useAccess();

  const [kindFilter, setKindFilter] = useState<VocabKind | "all">("all");
  const [langFilter, setLangFilter] = useState<"all" | "hindi" | "english">("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [kind, setKind] = useState<VocabKind>("word");
  const [language, setLanguage] = useState<"hindi" | "english">("hindi");
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [practising, setPractising] = useState<VocabItem | null>(null);

  const atLimit = !pro && vocab.length >= 5 && !editId;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vocab.filter((v) => {
      if (kindFilter !== "all" && v.kind !== kindFilter) return false;
      if (langFilter !== "all" && v.language !== langFilter) return false;
      if (!q) return true;
      return v.text.toLowerCase().includes(q) || (v.notes ?? "").toLowerCase().includes(q);
    });
  }, [vocab, kindFilter, langFilter, search]);

  const startEdit = (v?: VocabItem) => {
    setEditId(v?.id);
    setKind(v?.kind ?? "word");
    setLanguage(v?.language ?? "hindi");
    setText(v?.text ?? "");
    setNotes(v?.notes ?? "");
    setShowForm(true);
  };

  const onSave = () => {
    if (!text.trim()) return;
    if (atLimit) return;
    saveVocab({ id: editId, kind, language, text: text.trim(), notes: notes.trim() || undefined });
    setShowForm(false);
    setEditId(undefined);
    setText("");
    setNotes("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">My bank</h1>
          <p className="text-sm text-ink-400">Target words, tongue twisters &amp; passages in Hindi or English.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link to="/voice-check" className="btn-ghost py-2 text-xs text-teal-glow">
            Check speech
          </Link>
          <button className="btn-primary py-2 text-xs" onClick={() => startEdit()}>
            <IconPlus width={16} height={16} /> Add
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <input
          className="input py-2 text-sm"
          placeholder="Search your words, twisters, or passages…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex flex-wrap gap-1.5">
          {(["all", "word", "twister", "passage"] as const).map((k) => (
            <button
              key={k}
              className={`rounded-full border px-3 py-1 text-xs capitalize ${
                kindFilter === k ? "border-saffron-500 bg-saffron-500/15 text-saffron-300" : "border-ink-700 text-ink-400"
              }`}
              onClick={() => setKindFilter(k)}
            >
              {k === "all" ? "All types" : k}
            </button>
          ))}
          {(["all", "hindi", "english"] as const).map((l) => (
            <button
              key={l}
              className={`rounded-full border px-3 py-1 text-xs capitalize ${
                langFilter === l ? "border-teal-glow bg-teal-glow/15 text-teal-glow" : "border-ink-700 text-ink-400"
              }`}
              onClick={() => setLangFilter(l)}
            >
              {l === "all" ? "Both langs" : l}
            </button>
          ))}
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="card space-y-3 border-saffron-500/40">
          {atLimit ? (
            <>
              <UpgradeCard reason="Save unlimited Hindi & English target words, tongue twisters and audition passages with Pro." />
              <button className="btn-quiet w-full text-xs" onClick={() => setShowForm(false)}>Close</button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{editId ? "Edit item" : "Add target item"}</h2>
                <button className="text-ink-400" onClick={() => setShowForm(false)} aria-label="Close">
                  <IconClose width={18} height={18} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select className="input py-2 text-sm" value={kind} onChange={(e) => setKind(e.target.value as VocabKind)}>
                  <option value="word">Word(s)</option>
                  <option value="twister">Tongue twister</option>
                  <option value="passage">Passage / Monologue</option>
                </select>
                <select className="input py-2 text-sm" value={language} onChange={(e) => setLanguage(e.target.value as "hindi" | "english")}>
                  <option value="hindi">Hindi</option>
                  <option value="english">English</option>
                </select>
              </div>
              <textarea
                className={`input min-h-24 text-sm ${language === "hindi" ? "deva" : ""}`}
                placeholder={language === "hindi" ? "यहाँ शब्द, टंग ट्विस्टर या गद्यांश लिखें…" : "Paste your target word, tongue twister or passage…"}
                maxLength={4000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <input
                className="input py-2 text-sm"
                placeholder="Notes (e.g. nuqta sound, slow to fast)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="flex gap-2">
                <button className="btn-primary flex-1 py-2 text-sm" disabled={!text.trim()} onClick={onSave}>Save</button>
                <button className="btn-ghost py-2 text-sm" onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </>
          )}
        </div>
      )}

      {!pro && vocab.length >= 5 && !showForm && (
        <UpgradeCard reason="You've saved 5 free items. Go Pro for unlimited target words, tongue twisters and passages." />
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="card space-y-3">
          <p className="text-sm text-ink-300">
            {vocab.length === 0 ? "Your bank is empty. Tap any starter below to add it in one click:" : "No matches found."}
          </p>
          {vocab.length === 0 && (
            <div className="space-y-2">
              {STARTERS.map((s) => (
                <button
                  key={s.text}
                  className="w-full rounded-xl border border-ink-700 bg-ink-800/60 p-3 text-left text-xs hover:border-saffron-500/50"
                  onClick={() => saveVocab(s)}
                >
                  <div className="text-[10px] font-bold uppercase text-saffron-300">+ {s.kind} · {s.language}</div>
                  <div className={`mt-0.5 text-sm ${s.language === "hindi" ? "deva" : ""}`}>{s.text}</div>
                  <div className="mt-0.5 text-ink-400">{s.notes}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((v) => (
            <div key={v.id} className="card space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="chip capitalize">{v.kind} · {v.language}</span>
                <span className="text-ink-400">Practised {v.practiceCount}×</span>
              </div>
              <p className={`whitespace-pre-wrap text-base leading-relaxed ${v.language === "hindi" ? "deva" : ""}`}>{v.text}</p>
              {v.notes && <p className="text-xs text-ink-400">{v.notes}</p>}
              <div className="flex items-center gap-2 border-t border-ink-800 pt-2">
                <button className="btn-primary flex-1 py-2 text-xs" onClick={() => setPractising(v)}>
                  <IconPlay width={14} height={14} /> Practice timer
                </button>
                <button className="btn-ghost py-2 text-xs" onClick={() => startEdit(v)}>Edit</button>
                <button
                  className="btn-quiet text-red-400"
                  aria-label="Delete item"
                  onClick={() => {
                    if (window.confirm("Remove this item?")) deleteVocab(v.id);
                  }}
                >
                  <IconTrash width={16} height={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {practising && (
        <VocabTimerModal
          item={practising}
          onClose={() => setPractising(null)}
          onComplete={(sec) => {
            bumpVocab([practising.id]);
            logSession({
              startedAt: new Date(Date.now() - sec * 1000).toISOString(),
              endedAt: new Date().toISOString(),
              durationSec: Math.round(sec),
              kind: "custom",
              refId: `vocab:${practising.id}`,
              title: `${practising.kind}: ${practising.text.slice(0, 32)}`,
              programWeek: null,
              exerciseIds: [],
              completed: true,
            });
            setPractising(null);
          }}
        />
      )}
    </div>
  );
}

function VocabTimerModal({ item, onClose, onComplete }: { item: VocabItem; onClose: () => void; onComplete: (sec: number) => void }) {
  const [dur, setDur] = useState(60);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const mrRef = useRef<MediaRecorder | null>(null);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      lastRef.current = null;
      return;
    }
    lastRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - (lastRef.current ?? now)) / 1000;
      lastRef.current = now;
      setElapsed((prev) => {
        if (prev + dt >= dur) {
          setRunning(false);
          return dur;
        }
        return prev + dt;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [running, dur]);

  useEffect(() => {
    return () => {
      if (recUrl) URL.revokeObjectURL(recUrl);
      if (mrRef.current && mrRef.current.state !== "inactive") {
        mrRef.current.stop();
        mrRef.current.stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [recUrl]);

  const toggleRec = async () => {
    if (recording && mrRef.current) {
      mrRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        setRecUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        stream.getTracks().forEach((t) => t.stop());
      };
      mrRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      // ignore
    }
  };

  const left = Math.max(0, dur - elapsed);

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-4 sm:place-items-center">
      <div className="card w-full max-w-md space-y-4 border-saffron-500/40 bg-ink-900">
        <div className="flex items-center justify-between">
          <span className="chip capitalize">{item.kind} · {item.language}</span>
          <button className="text-ink-400" onClick={onClose} aria-label="Close timer">
            <IconClose width={20} height={20} />
          </button>
        </div>

        <p className={`max-h-40 overflow-y-auto whitespace-pre-wrap text-lg leading-relaxed ${item.language === "hindi" ? "deva" : ""}`}>
          {item.text}
        </p>

        <div className="flex justify-center gap-2">
          {[60, 120, 180].map((s) => (
            <button
              key={s}
              className={`rounded-full border px-3 py-1 text-xs ${dur === s ? "border-saffron-500 text-saffron-300" : "border-ink-700 text-ink-400"}`}
              onClick={() => {
                setDur(s);
                setElapsed(0);
                setRunning(false);
              }}
            >
              {s / 60} min
            </button>
          ))}
        </div>

        <div className="text-center text-5xl font-extrabold tabular-nums">{fmtDuration(left)}</div>

        <div className="flex items-center justify-center gap-3">
          <button className="btn-primary px-6" onClick={() => setRunning((r) => !r)}>
            {running ? <><IconPause width={18} height={18} /> Pause</> : <><IconPlay width={18} height={18} /> Start</>}
          </button>
          <button className={`btn ${recording ? "bg-red-500 text-white" : "btn-ghost"}`} onClick={toggleRec}>
            <IconMic width={16} height={16} /> {recording ? "Stop" : "Rec"}
          </button>
        </div>

        {recUrl && <audio src={recUrl} controls className="h-9 w-full" />}

        <button className="btn-ghost w-full text-xs" onClick={() => onComplete(Math.max(15, elapsed || dur))}>
          Mark practised &amp; log
        </button>
      </div>
    </div>
  );
}
