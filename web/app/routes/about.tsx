import { Link } from "react-router";
import type { Route } from "./+types/about";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "About",
    description: "The pedagogy behind Speech & Voice Studio: Natyashastra, pranayama, Hindi diction and modern SOVT voice science.",
    path: "/about",
  });
}

export default function About() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-extrabold">About {SITE.name}</h1>
      <p className="text-ink-300 leading-relaxed">
        {SITE.name} is a mobile-first daily riyaz app built for Hindi and English actors, theatre performers, voice-over artists,
        conference speakers, teachers, podcasters and anyone who wants a clearer, deeper and more resilient speaking voice.
      </p>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Our methodology</h2>
        <p className="text-sm leading-relaxed text-ink-300">
          Instead of generic playlists, every routine follows a strict 7-phase physiological sequence:
          <b> Release → Breath → Resonance/SOVT → Pitch → Articulation → Applied Text → Cool-down</b>.
          Every session begins calmly with Nadi Shodhana so extrinsic throat tension drops before you work on projection or speed.
        </p>
        <p className="text-sm leading-relaxed text-ink-300">
          Our 71 drills draw from Indian theatre &amp; classical traditions (Natyashastra Ch. XIX, <i>Kharaj</i> riyaz, <i>Kaku</i>, <i>Balaghat</i>,
          Hindi <i>nuqta</i> and retroflex phonology, Hatha Yoga pranayama) alongside modern evidence-based voice pedagogy
          (Linklater, Lessac, Knight-Thompson, Cicely Berry, Vocal Function Exercises and SOVT straw phonation).
        </p>
      </section>

      <section className="card space-y-2">
        <h2 className="text-lg font-bold">Not a medical tool</h2>
        <p className="text-sm leading-relaxed text-ink-300">
          This app provides structured voice and speech coaching for self-training. It does not diagnose or treat medical voice disorders.
          Safety screener flags automatically swap out breath-retention or jaw drills when needed.
        </p>
      </section>

      <Link to="/start" className="btn-primary">Build my routine</Link>
    </main>
  );
}
