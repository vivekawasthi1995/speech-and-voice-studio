import { Link } from "react-router";
import type { Route } from "./+types/guides";
import { GUIDES } from "~/lib/guides-data";
import { buildMeta, canonical, jsonLd } from "~/lib/seo";

export function meta({}: Route.MetaArgs) {
  return buildMeta({
    title: "Voice & Speech Guides (Hindi & English) | Speech & Voice Studio",
    description:
      "Practical, science-backed guides on building a deeper voice naturally, Hindi Nuqta & श-ष-स clarity, stopping mumbling in interviews, pre-audition warm-ups, and breath control.",
    path: "/guides",
  });
}

export default function GuidesHub() {
  const ld = jsonLd({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Speech & Voice Training Guides (Hindi & English)",
    url: canonical("/guides"),
    description: "Practical bilingual guides for voice resonance, Hindi/English diction, breath control, and stage stamina.",
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />

      <section className="text-center">
        <span className="chip border-teal-glow/40 text-teal-glow">Hindi + English Voice Science</span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
          Voice &amp; Speech Training Guides
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-ink-300">
          Actionable vocal acoustics, <em>Kharaj</em> resonance, Hindi <em>Nuqta</em> diction, and interview clarity — backed by Speech-Language Pathology and classical <em>Riyaz</em>.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <Link
            key={g.slug}
            to={`/guides/${g.slug}`}
            className="card group flex flex-col justify-between transition hover:border-saffron-500/50"
          >
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="chip">{g.category}</span>
                <span className="text-ink-400">{g.readMinutes} min read</span>
              </div>
              <h2 className="mt-3 text-lg font-bold leading-snug group-hover:text-saffron-300">{g.title}</h2>
              {g.hindiSubtitle && <p className="deva mt-1 text-xs text-ink-400">{g.hindiSubtitle}</p>}
              <p className="mt-2 text-sm text-ink-300">{g.description}</p>
            </div>
            <div className="mt-4 text-xs font-bold text-saffron-300">Read guide →</div>
          </Link>
        ))}
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-4 border-saffron-500/30 bg-saffron-500/5">
        <div>
          <h2 className="text-lg font-bold">Ready to measure your voice?</h2>
          <p className="text-sm text-ink-300">Try our free Pitch (Hz), Volume (dB), and Breath Hold tests right in your browser.</p>
        </div>
        <Link to="/tools" className="btn-primary text-sm">Open Free Voice Tools →</Link>
      </section>
    </div>
  );
}
