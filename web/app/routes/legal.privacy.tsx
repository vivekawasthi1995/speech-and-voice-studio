import type { Route } from "./+types/legal.privacy";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Privacy Policy",
    description: "How Speech & Voice Studio handles your account, practice logs, local microphone recordings and payments.",
    path: "/privacy",
  });
}

export default function Privacy() {
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-relaxed text-ink-300">
      <h1 className="text-3xl font-extrabold text-ink-100">Privacy Policy</h1>
      <p className="text-xs text-ink-400">Last updated: December 20, 2026</p>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">1. What we collect</h2>
        <p>When you use {SITE.name} as a guest, your preferences and practice logs stay strictly in your browser's local storage.</p>
        <p>When you sign in with Google, we store your email, display name, avatar URL, onboarding answers, practice logs, custom routines, vocabulary/passage bank and checkpoints in our Supabase database.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">2. Microphone recordings &amp; Voice Check</h2>
        <p>Self-check recordings made inside the practice timer stay strictly in your browser memory and are <b>never uploaded</b>. In-browser acoustic measurements (pitch, sustain, volume) also run 100% locally on your device.</p>
        <p>When you explicitly submit a 1–2 minute clip in the optional <b>Voice &amp; Pronunciation Check</b> tool, the audio is transmitted solely to our pronunciation analyzer to compute word-level phoneme scores and is deleted immediately after the response is returned — never permanently stored or used to train models.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">3. Payments</h2>
        <p>Subscriptions are processed securely by Razorpay. We never see or store your card numbers, CVV or UPI PIN. We only retain subscription status and Razorpay subscription IDs to unlock Pro features.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">4. Analytics &amp; errors</h2>
        <p>We may use cookieless web analytics and error monitoring (e.g. Cloudflare Web Analytics, Sentry) to fix bugs and improve performance.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">5. Data deletion</h2>
        <p>To request deletion of your account and all saved data, email <a href={`mailto:${SITE.supportEmail}`} className="text-saffron-300 underline">{SITE.supportEmail}</a>.</p>
      </section>
    </main>
  );
}
