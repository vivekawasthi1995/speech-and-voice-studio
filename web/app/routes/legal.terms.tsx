import type { Route } from "./+types/legal.terms";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Terms of Service",
    description: "Terms of using Speech & Voice Studio.",
    path: "/terms",
  });
}

export default function Terms() {
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-relaxed text-ink-300">
      <h1 className="text-3xl font-extrabold text-ink-100">Terms of Service</h1>
      <p className="text-xs text-ink-400">Last updated: December 20, 2026</p>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">1. Coaching, not medical advice</h2>
        <p>{SITE.name} provides educational voice and speech training drills. It is not medical advice, diagnosis or speech-language therapy. Progress percentages are estimates based on research and logged practice, not guaranteed outcomes. Stop any drill immediately if you feel pain, dizziness or vocal strain, and consult an ENT or SLP if hoarseness persists longer than 2 weeks.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">2. Subscriptions</h2>
        <p>Pro access is billed monthly at ₹{SITE.priceInr}/month (INR) via Razorpay and renews automatically until cancelled. You may cancel anytime from your Account page.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">3. User content</h2>
        <p>Words, tongue twisters and passages you add to your personal bank remain yours. We store them only to power your practice sessions.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">4. Contact</h2>
        <p>Questions about these terms? Email <a href={`mailto:${SITE.supportEmail}`} className="text-saffron-300 underline">{SITE.supportEmail}</a>.</p>
      </section>
    </main>
  );
}
