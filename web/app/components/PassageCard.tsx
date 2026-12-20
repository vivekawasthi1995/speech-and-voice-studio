import { Fragment } from "react";
import type { Passage } from "~/lib/types";

/**
 * Renders the passage formatting legend:
 *   **bold** → operative word, *italic* → delivery cue, / → 1-beat pause, // → 2-beat pause.
 */
export function FormattedText({ text, className = "" }: { text: string; className?: string }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\/\/|\s\/\s|\/)/g).filter((t) => t !== "");
  return (
    <p className={`leading-loose ${className}`}>
      {tokens.map((t, i) => {
        if (t.startsWith("**")) return <strong key={i} className="rounded bg-saffron-500/20 px-1 text-saffron-300">{t.slice(2, -2)}</strong>;
        if (t.startsWith("*")) return <em key={i} className="text-ink-400">{t.slice(1, -1)}</em>;
        if (t === "//") return <span key={i} className="mx-1 inline-block rounded bg-lotus-400/20 px-1.5 text-[10px] font-bold text-lotus-400 align-middle">‖ 2</span>;
        if (t.trim() === "/") return <Fragment key={i}> <span className="mx-0.5 inline-block rounded bg-ink-700 px-1.5 text-[10px] font-bold text-ink-300 align-middle">| 1</span> </Fragment>;
        return <Fragment key={i}>{t}</Fragment>;
      })}
    </p>
  );
}

export function PassageCard({ passage, script }: { passage: Passage; script: "devanagari" | "romanized" }) {
  const isHindi = passage.language === "Hindi (P0)";
  const main = passage.text_english ?? (script === "romanized" ? passage.text_romanized : passage.text_devanagari);
  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800/70 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-saffron-300">{passage.skill_focus}</span>
        <span className="chip">{passage.duration_sec}s</span>
      </div>
      <FormattedText text={passage.delivery_cue} className="mb-2 text-xs" />
      {main && <FormattedText text={main} className={`text-lg ${isHindi && script === "devanagari" ? "deva" : ""}`} />}
      {passage.variations && (
        <div className="space-y-3">
          {(passage.base_sentence_devanagari || passage.base_sentence_english) && (
            <p className={`text-lg ${isHindi ? "deva" : ""}`}>
              {passage.base_sentence_english ??
                (script === "romanized" ? passage.base_sentence_romanized : passage.base_sentence_devanagari)}
            </p>
          )}
          {passage.variations.map((v) => (
            <div key={v.tone} className="rounded-xl bg-ink-900 p-3">
              <div className="text-xs font-bold uppercase tracking-wide text-lotus-400">{v.tone}</div>
              <FormattedText text={v.cue} className="text-xs" />
              <FormattedText
                text={
                  (v.formatted_english ?? (script === "romanized" ? v.formatted_romanized : v.formatted_devanagari)) || ""
                }
                className={`text-base ${isHindi && script === "devanagari" ? "deva" : ""}`}
              />
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-ink-400">
        <span><b className="text-saffron-300">bold</b> = stress word</span>
        <span>| 1 = short pause</span>
        <span>‖ 2 = breath pause</span>
      </div>
    </div>
  );
}
