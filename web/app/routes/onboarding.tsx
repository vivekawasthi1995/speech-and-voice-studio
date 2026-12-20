import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import type { Route } from "./+types/onboarding";
import { IconPrev } from "~/components/icons";
import { Logo, ProgressBar } from "~/components/ui";
import { BUDGETS, FOCUS_AREAS, GOALS, PROFESSIONS, SAFETY_FLAGS } from "~/lib/catalog";
import { track } from "~/lib/monitoring";
import { useStore } from "~/lib/store";
import type { FocusArea, GoalKey, Language, ProfessionKey, SafetyFlag } from "~/lib/types";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Build your routine | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

const RATING_WORDS = ["", "Struggling", "Very weak", "Weak", "Below average", "Okay", "Decent", "Good", "Strong", "Very strong", "Expert"];

export default function Onboarding() {
  const navigate = useNavigate();
  const existing = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const [step, setStep] = useState(0);
  const [profession, setProfession] = useState<ProfessionKey | null>(null);
  const [goal, setGoal] = useState<GoalKey | null>(null);
  const [focus, setFocus] = useState<FocusArea[]>([]);
  const [ratings, setRatings] = useState<Partial<Record<FocusArea, number>>>({});
  const [language, setLanguage] = useState<Language>("hindi");
  const [minutes, setMinutes] = useState(15);
  const [days, setDays] = useState(5);
  const [flags, setFlags] = useState<SafetyFlag[]>([]);

  useEffect(() => {
    if (existing) {
      setProfession(existing.profession);
      setGoal(existing.goal);
      setFocus(existing.focusAreas);
      setRatings(existing.ratings);
      setLanguage(existing.language);
      setMinutes(existing.minutesPerDay);
      setDays(existing.daysPerWeek);
      setFlags(existing.safetyFlags);
    }
  }, [existing]);

  const TOTAL = 6;
  const canNext = [!!profession, !!goal, focus.length > 0, focus.every((f) => ratings[f]), true, true][step];

  const next = () => {
    if (step < TOTAL - 1) {
      setStep(step + 1);
      track("onboarding_step", { step: step + 1 });
      return;
    }
    setProfile({
      profession: profession!,
      goal: goal!,
      focusAreas: focus,
      ratings,
      language,
      minutesPerDay: minutes,
      daysPerWeek: days,
      safetyFlags: flags,
    });
    track("onboarding_complete", { profession, goal, focus: focus.join(","), minutes, days, language });
    navigate("/plan?new=1");
  };

  const toggleFocus = (f: FocusArea) => {
    setFocus((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : cur.length >= 3 ? cur : [...cur, f]));
    setRatings((r) => ({ ...r, [f]: r[f] ?? 4 }));
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-4 pb-6">
      <header className="safe-top flex items-center gap-3 py-4">
        {step > 0 ? (
          <button aria-label="Back" className="text-ink-300" onClick={() => setStep(step - 1)}>
            <IconPrev />
          </button>
        ) : (
          <Logo />
        )}
        <ProgressBar value={((step + 1) / TOTAL) * 100} className="flex-1" />
        <span className="text-xs text-ink-400">{step + 1}/{TOTAL}</span>
      </header>

      <main className="flex-1">
        {step === 0 && (
          <Q title="What do you do?" sub="We tune drills to the demands of your work.">
            <div className="grid gap-2">
              {PROFESSIONS.map((p) => (
                <button key={p.key} className="option flex items-center gap-3" aria-pressed={profession === p.key} onClick={() => setProfession(p.key)}>
                  <span className="text-xl">{p.emoji}</span>
                  <span className="font-medium">{p.label}</span>
                </button>
              ))}
            </div>
          </Q>
        )}

        {step === 1 && (
          <Q title="Why are you practising?" sub="Your main reason right now.">
            <div className="grid gap-2">
              {GOALS.map((g) => (
                <button key={g.key} className="option flex items-center gap-3" aria-pressed={goal === g.key} onClick={() => setGoal(g.key)}>
                  <span className="text-xl">{g.emoji}</span>
                  <span className="font-medium">{g.label}</span>
                </button>
              ))}
            </div>
          </Q>
        )}

        {step === 2 && (
          <Q title="What do you want to fix?" sub="Pick up to 3 — your top pick gets the most time.">
            <div className="grid gap-2">
              {FOCUS_AREAS.map((f) => {
                const idx = focus.indexOf(f.key);
                return (
                  <button key={f.key} className="option" aria-pressed={idx !== -1} onClick={() => toggleFocus(f.key)}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {f.label} <span className="deva text-sm font-normal text-ink-400">· {f.hindi}</span>
                      </span>
                      {idx !== -1 && <span className="grid h-6 w-6 place-items-center rounded-full bg-saffron-500 text-xs font-bold text-ink-950">{idx + 1}</span>}
                    </div>
                    <p className="mt-1 text-sm text-ink-300">{f.blurb}</p>
                  </button>
                );
              })}
            </div>
          </Q>
        )}

        {step === 3 && (
          <Q title="Rate yourself honestly" sub="1 = really struggling · 10 = expert, even at fast pace. We'll re-check on day 30, 60 and 90.">
            <div className="space-y-4">
              {focus.map((f) => {
                const meta = FOCUS_AREAS.find((x) => x.key === f)!;
                const v = ratings[f] ?? 4;
                return (
                  <div key={f} className="card">
                    <div className="font-semibold">{meta.label}</div>
                    <p className="mt-1 text-sm text-ink-300">{meta.ratingPrompt}</p>
                    <div className="mt-3 flex items-center gap-3">
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={v}
                        onChange={(e) => setRatings((r) => ({ ...r, [f]: Number(e.target.value) }))}
                        className="flex-1"
                        aria-label={`${meta.label} self rating`}
                      />
                      <span className="w-10 text-right text-2xl font-bold text-saffron-400">{v}</span>
                    </div>
                    <div className="text-right text-xs text-ink-400">{RATING_WORDS[v]}</div>
                  </div>
                );
              })}
            </div>
          </Q>
        )}

        {step === 4 && (
          <Q title="Which language do you perform in?" sub="We'll prioritise drills and passages in this language.">
            <div className="grid gap-2">
              {(
                [
                  ["hindi", "हिंदी · Hindi", "Nuqta, retroflex, mahaprana, श-ष-स, Kaku"],
                  ["english", "English", "Articulation, phrasing and stress in English"],
                  ["both", "Both", "A bilingual mix"],
                ] as [Language, string, string][]
              ).map(([k, t, d]) => (
                <button key={k} className="option" aria-pressed={language === k} onClick={() => setLanguage(k)}>
                  <div className="font-semibold deva">{t}</div>
                  <div className="text-sm text-ink-300">{d}</div>
                </button>
              ))}
            </div>
          </Q>
        )}

        {step === 5 && (
          <Q title="How much time can you commit?" sub="Be realistic — consistency beats long sessions. You can change this any day.">
            <div className="text-sm font-semibold text-ink-300">Minutes per day</div>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {BUDGETS.map((b) => (
                <button key={b} className="option p-2 text-center font-semibold" aria-pressed={minutes === b} onClick={() => setMinutes(b)}>
                  {b}
                </button>
              ))}
            </div>
            <div className="mt-6 text-sm font-semibold text-ink-300">Days per week</div>
            <div className="mt-2 grid grid-cols-7 gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button key={d} className="option p-2 text-center font-semibold" aria-pressed={days === d} onClick={() => setDays(d)}>
                  {d}
                </button>
              ))}
            </div>
            <details className="card mt-6">
              <summary className="cursor-pointer text-sm font-semibold">Health check (optional, recommended)</summary>
              <p className="mt-2 text-xs text-ink-400">We automatically swap out breath-holds or jaw drills that aren't safe for you.</p>
              <div className="mt-3 space-y-2">
                {SAFETY_FLAGS.map((f) => (
                  <label key={f.key} className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-saffron-500"
                      checked={flags.includes(f.key)}
                      onChange={(e) => setFlags((cur) => (e.target.checked ? [...cur, f.key] : cur.filter((x) => x !== f.key)))}
                    />
                    {f.label}
                  </label>
                ))}
              </div>
            </details>
          </Q>
        )}
      </main>

      <div className="safe-bottom sticky bottom-0 bg-gradient-to-t from-ink-950 via-ink-950 to-transparent pt-4">
        <button className="btn-primary w-full text-base" disabled={!canNext} onClick={next}>
          {step === TOTAL - 1 ? "Create my routine" : "Continue"}
        </button>
      </div>
    </div>
  );
}

function Q({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="pt-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      {sub && <p className="mt-1 text-sm text-ink-300">{sub}</p>}
      <div className="mt-5">{children}</div>
    </div>
  );
}
