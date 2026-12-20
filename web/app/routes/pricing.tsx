import { Link } from "react-router";
import type { Route } from "./+types/pricing";
import { UpgradeCard, useAccess } from "~/components/Access";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: `Pricing — ₹${SITE.priceInr}/month`,
    description:
      "Free 5-minute voice warm-up with zero sign-up plus a free 2-week 5–10 min starter routine. Upgrade to Pro for ₹79/month for 15–60 min routines, full 90-day progression, 71-exercise bank, and unlimited custom drills.",
    path: "/pricing",
  });
}

const FEATURES: [string, string, string][] = [
  ["5-min Quick Warm-up (no sign-up)", "✓", "✓"],
  ["Guided timer + breath pacer", "✓", "✓"],
  ["Cloud streak & calendar sync (with Google sign-in)", "✓", "✓"],
  ["Personalised daily duration", "5–10 min", "5–60 min"],
  ["Personalised progressive program", "First 2 weeks", "Full 90 days + Maintenance"],
  ["Browse full 71-exercise bank", "—", "✓ Full access"],
  ["Custom routines & audition drills", "1 routine", "Unlimited"],
  ["Personal words, twisters & passages bank", "5 items", "Unlimited"],
];

export default function Pricing() {
  const { pro } = useAccess();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${SITE.name} Pro`,
    description: "Monthly personalised voice and speech coaching routine (Hindi & English).",
    offers: {
      "@type": "Offer",
      price: String(SITE.priceInr),
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: `${SITE.url}/pricing`,
    },
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="text-center">
        <span className="chip border-saffron-500/40 text-saffron-300">Simple monthly pricing</span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Start free. Go Pro for ₹{SITE.priceInr}/month.</h1>
        <p className="mx-auto mt-3 max-w-xl text-ink-300">
          Less than a cup of coffee a week for a structured 90-day voice &amp; speech riyaz plan. Cancel anytime.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        <div className="card flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-ink-400">Free</div>
            <div className="mt-2 text-4xl font-extrabold">₹0</div>
            <p className="mt-1 text-sm text-ink-400">Forever free, no card required.</p>
            <ul className="mt-5 space-y-2 text-sm text-ink-300">
              <li>✓ Free 5-min Quick Warm-up (no sign-up)</li>
              <li>✓ Breath pacer &amp; countdown timers</li>
              <li>✓ 2-week personalised starter (5–10 min/day)</li>
              <li>✓ 1 custom routine &amp; 5 target words</li>
              <li>✓ Save progress free with Google sign-in</li>
            </ul>
          </div>
          <Link to="/start" className="btn-ghost mt-6 w-full">Start free</Link>
        </div>

        <div>
          {pro ? (
            <div className="card border-teal-glow/40 bg-teal-glow/5 text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-teal-glow">Current plan</div>
              <h2 className="mt-2 text-2xl font-bold">You're already Pro!</h2>
              <p className="mt-2 text-sm text-ink-300">Enjoy full access to your 90-day program and unlimited tools.</p>
              <Link to="/app" className="btn-primary mt-5 w-full">Go to Today</Link>
            </div>
          ) : (
            <UpgradeCard />
          )}
        </div>
      </div>

      <section className="mt-12 overflow-x-auto">
        <h2 className="mb-4 text-xl font-bold">Compare plans</h2>
        <table className="w-full min-w-[480px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-ink-700 text-ink-400">
              <th className="py-2 pr-4 font-medium">Feature</th>
              <th className="py-2 px-4 font-medium">Free</th>
              <th className="py-2 pl-4 font-medium text-saffron-300">Pro (₹{SITE.priceInr}/mo)</th>
            </tr>
          </thead>
          <tbody>
            {FEATURES.map(([name, free, paid]) => (
              <tr key={name} className="border-b border-ink-800/80">
                <td className="py-3 pr-4 text-ink-200">{name}</td>
                <td className="py-3 px-4 text-ink-400">{free}</td>
                <td className="py-3 pl-4 font-medium text-ink-100">{paid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-12 space-y-3">
        <h2 className="text-xl font-bold">Billing FAQ</h2>
        <details className="card">
          <summary className="cursor-pointer font-semibold">How do I pay?</summary>
          <p className="mt-2 text-sm text-ink-300">Payments are processed securely via Razorpay (UPI AutoPay, debit/credit cards, e-mandate).</p>
        </details>
        <details className="card">
          <summary className="cursor-pointer font-semibold">Can I cancel anytime?</summary>
          <p className="mt-2 text-sm text-ink-300">
            Yes. Cancel in Account → Cancel renewal anytime. Your Pro access stays active until the end of the current paid month.
            Read our <Link to="/refund-policy" className="underline">refund &amp; cancellation policy</Link>.
          </p>
        </details>
      </section>
    </main>
  );
}
