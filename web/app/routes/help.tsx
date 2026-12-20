import { Link } from "react-router";
import type { Route } from "./+types/help";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Help & FAQ",
    description: "How to install the app on your phone home screen, follow breathing timers safely, track your 90-day progress, and manage your subscription.",
    path: "/help",
  });
}

const FAQS = [
  {
    q: "How do I add the app to my phone home screen?",
    a: "On Android (Chrome): open the menu (⋮) and tap “Install app” or “Add to Home screen”. On iPhone/iPad (Safari): tap the Share button (⎋) and select “Add to Home Screen”. It launches full-screen and works offline for your drills.",
  },
  {
    q: "Why does every routine start with Nadi Shodhana breathing?",
    a: "Relaxed alternate-nostril breathing lowers neck and laryngeal tension before you vocalise, helping your voice settle into a fuller, deeper chest resonance without forcing.",
  },
  {
    q: "How does weekly progression work?",
    a: "Every 7 days, if you complete at least 60% of your committed sessions, your program advances to the next week with slightly higher breath ratios, sustain targets and articulation speed. If you miss most of the week, it repeats gently.",
  },
  {
    q: "What happens after 90 days?",
    a: "After Week 13, your account enters Expert Maintenance Mode — a standard 6-day rotating routine covering bass/Kharaj, Hindi nuqta & clarity, breath phrasing, prosody, stamina and integrated performance.",
  },
  {
    q: "Is my voice recording uploaded anywhere?",
    a: "No. Self-check microphone recordings stay strictly in your browser memory for instant playback and are cleared when you leave the drill.",
  },
  {
    q: "What if my voice feels hoarse or strained?",
    a: "Never whisper to rest a tired voice. Pause projection and use gentle straw phonation (SOVT), soft yawn-sighs, room-temperature water and silence. If hoarseness lasts more than 2 weeks, consult an ENT or speech-language pathologist.",
  },
  {
    q: "How do I cancel my ₹79/month subscription?",
    a: "Sign in, open Account, and tap “Cancel renewal”. Access continues until the end of your current paid billing month.",
  },
];

export default function Help() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold">Help &amp; FAQ</h1>
      <p className="mt-2 text-ink-300">Everything you need to get the most out of {SITE.name}.</p>

      <div className="mt-8 space-y-3">
        {FAQS.map((f) => (
          <details key={f.q} className="card">
            <summary className="cursor-pointer font-semibold">{f.q}</summary>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">{f.a}</p>
          </details>
        ))}
      </div>

      <div className="card mt-10 text-center">
        <p className="text-sm text-ink-300">Still have a question?</p>
        <Link to="/contact" className="btn-primary mt-3">Contact support</Link>
      </div>
    </main>
  );
}
