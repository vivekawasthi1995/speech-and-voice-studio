import { Link } from "react-router";
import type { Route } from "./+types/home";
import { LineChart, SERIES_COLORS } from "~/components/Charts";
import { FOCUS_AREAS, PROFESSIONS } from "~/lib/catalog";
import { projectionSeries } from "~/lib/progress";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: `${SITE.name} — Voice & speech exercises for actors and speakers (Hindi + English)`,
    description:
      "Personalised daily voice training: Nadi Shodhana, resonance, Hindi diction (nuqta, retroflex), deep voice, breath control and stamina drills with timers. Free 5-minute warm-up. ₹79/month for your 90-day plan.",
    path: "/",
  });
}

const FAQ = [
  {
    q: "How fast will my voice improve?",
    a: "With 20 minutes a day, 6 days a week, most learners close about half the gap to their goal in 30 days (Beginner → Intermediate) and reach Expert level in about 90 days. Shorter practice still helps — just slower.",
  },
  {
    q: "Is it in Hindi or English?",
    a: "Both. Hindi drills cover nuqta, retroflex, mahaprana, श-ष-स and conjuncts; English drills cover articulation and phrasing. Passages show Devanagari or Roman script.",
  },
  {
    q: "Do I need to sign up?",
    a: "No. The quick 5-minute warm-up and your 2-week 5–10 min starter routine are free. Sign in with Google to save your progress across devices, and go Pro (₹79/month) for 15–60 min routines, the full 90-day program and the 71-exercise bank.",
  },
  {
    q: "Can I make my own routine, like a 3-minute pre-audition drill?",
    a: "Yes. Build as many custom routines as you like — daily, long-session or pre-audition — each with its own timers.",
  },
];

export default function Home() {
  const demo = [
    { label: "5 min × 5 days", m: 5, d: 5 },
    { label: "20 min × 6 days", m: 20, d: 6 },
    { label: "45 min × 7 days", m: 45, d: 7 },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: SITE.name,
      url: SITE.url,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Any (installable web app)",
      inLanguage: ["en", "hi"],
      offers: [
        { "@type": "Offer", price: "0", priceCurrency: "INR", name: "Free quick warm-ups" },
        { "@type": "Offer", price: String(SITE.priceInr), priceCurrency: "INR", name: "Pro monthly" },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="mx-auto max-w-5xl px-4 pt-14 pb-10 text-center sm:pt-20">
        <span className="chip border-saffron-500/40 text-saffron-300">आवाज़ की रोज़ की रियाज़ · Daily voice riyaz</span>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
          A clearer, deeper, <span className="bg-gradient-to-r from-saffron-400 to-lotus-400 bg-clip-text text-transparent">stronger voice</span> in 90 days
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-ink-300">
          Answer 4 quick questions. Get a personalised daily routine — starting with Nadi Shodhana — that levels up every week.
          For actors, voice-over artists, speakers, teachers and creators. Hindi & English.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/start" className="btn-primary px-6 text-base">Build my routine — free</Link>
          <Link to="/tools/voice-pitch" className="btn-ghost px-6 text-base">🎙️ Test my Voice Pitch (Hz)</Link>
          <Link to="/practice?type=quick&min=5" className="btn-quiet px-4 text-sm">▶ 5-min warm-up</Link>
        </div>
        <p className="mt-3 text-xs text-ink-400">No sign-up needed · Works on any phone · Add to home screen</p>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-4 sm:grid-cols-3">
        {[
          ["🧘", "Starts calm", "Every routine opens with Nadi Shodhana breathing to drop tension and lower your pitch naturally."],
          ["⏱️", "Guided timers", "Countdown per drill and a breath pacer for inhale · hold · exhale. Screen stays awake."],
          ["📈", "Weekly progression", "Ratios, sustain targets and tempo increase every week — Foundation → Expansion → Mastery."],
        ].map(([e, t, d]) => (
          <div key={t} className="card">
            <div className="text-2xl">{e}</div>
            <h2 className="mt-2 font-semibold">{t}</h2>
            <p className="mt-1 text-sm text-ink-300">{d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-5xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="chip border-teal-glow/40 text-teal-glow">100% Free · Export Shareable PNG Cards</span>
            <h2 className="mt-2 text-2xl font-bold">Instant Voice Tools (Runs Locally in Browser)</h2>
          </div>
          <Link to="/tools" className="text-sm font-semibold text-saffron-300 hover:underline">All voice tools →</Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link to="/tools/voice-pitch" className="card transition hover:border-saffron-500/50">
            <div className="text-xs font-bold uppercase text-saffron-300">Pitch &amp; Kharaj</div>
            <h3 className="mt-1 font-bold">Voice Pitch Analyzer (Hz)</h3>
            <p className="mt-1 text-xs text-ink-300">Find your speaking Hz, deepest bass note &amp; export a PNG Voice Card.</p>
          </Link>
          <Link to="/tools/volume-meter" className="card transition hover:border-teal-glow/50">
            <div className="text-xs font-bold uppercase text-teal-glow">Projection &amp; dB</div>
            <h3 className="mt-1 font-bold">Stage Volume Meter</h3>
            <p className="mt-1 text-xs text-ink-300">Measure loudness &amp; check if your voice fades at the end of sentences.</p>
          </Link>
          <Link to="/tools/breath-pace" className="card transition hover:border-lotus-400/50">
            <div className="text-xs font-bold uppercase text-lotus-400">Stamina &amp; WPM</div>
            <h3 className="mt-1 font-bold">Breath Hold &amp; Pace Test</h3>
            <p className="mt-1 text-xs text-ink-300">Auto-timing Aakar sustain stopwatch + 30s Hindi/English WPM test.</p>
          </Link>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-5xl px-4">
        <h2 className="text-2xl font-bold">What do you want to fix?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {FOCUS_AREAS.map((f) => (
            <div key={f.key} className="card">
              <div className="font-semibold">{f.label} <span className="deva text-ink-400">· {f.hindi}</span></div>
              <p className="mt-1 text-sm text-ink-300">{f.blurb}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 grid max-w-5xl items-center gap-8 px-4 sm:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold">See how fast you can improve</h2>
          <p className="mt-3 text-ink-300">
            Our progress model follows how motor skills are really learned: fast early gains, then steady refinement.
            Starting as a Beginner (3/10), here is your projected level by week.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {demo.map((d, i) => {
              const s = projectionSeries(30, d.m, d.d);
              return (
                <li key={d.label} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES_COLORS[i] }} />
                  <span className="w-32 text-ink-300">{d.label}</span>
                  <span className="text-ink-400">+{s[1].gain.toFixed(0)}%/week at start → {Math.round(s[13].score)}/100 by day 90</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="card">
          <LineChart
            series={demo.map((d, i) => ({
              label: d.label,
              color: SERIES_COLORS[i],
              points: projectionSeries(30, d.m, d.d).map((p) => ({ x: p.week, y: p.score })),
            }))}
          />
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-5xl px-4">
        <h2 className="text-2xl font-bold">Made for performers and professionals</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {PROFESSIONS.map((p) => (
            <span key={p.key} className="chip text-sm">{p.emoji} {p.label}</span>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-3xl px-4">
        <h2 className="text-2xl font-bold">Questions</h2>
        <div className="mt-4 space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="card">
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="mt-2 text-sm text-ink-300">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link to="/start" className="btn-primary px-8 text-base">Start free</Link>
        </div>
      </section>
    </main>
  );
}
