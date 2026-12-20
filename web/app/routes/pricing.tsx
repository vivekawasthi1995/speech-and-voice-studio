import { Link } from "react-router";
import type { Route } from "./+types/pricing";
import { UpgradeCard, useAccess, useCurrency } from "~/components/Access";
import { PRICING, SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Pricing — India (₹79/mo, ₹200/3mo, ₹600/yr) & US ($4.99/mo, $34.99/yr)",
    description:
      "Transparent voice coaching pricing: Free 5-min warm-up + 2-week starter + free Pitch/Volume/Breath tools. Pro from ₹50/mo (₹600/yr) in India or $2.92/mo ($34.99/yr) in the US — half the price of competitors.",
    path: "/pricing",
  });
}

const FEATURES: [string, string, string][] = [
  ["Free interactive Voice Tools (Pitch, Volume, Breath + PNG Share)", "✓ Free", "✓ Free"],
  ["5-min Quick Warm-up (no sign-up)", "✓", "✓"],
  ["Guided timer + animated breath pacer + audio guides", "✓", "✓"],
  ["Before/After Voice Journal (local recordings)", "✓", "✓"],
  ["Quiet / Shared-Room Mode", "✓", "✓"],
  ["Personalised daily duration", "5–10 min", "5–60 min"],
  ["Personalised progressive program", "First 2 weeks", "Full 90 days + Maintenance"],
  ["Browse full 71-exercise bank (backend-protected)", "—", "✓ Full access"],
  ["Custom routines & audition drills", "1 routine", "Unlimited"],
  ["Personal words, twisters & passages bank", "5 items", "Unlimited"],
];

export default function Pricing() {
  const { pro } = useAccess();
  const [currency, setCurrency] = useCurrency();
  const plans = PRICING[currency];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${SITE.name} Pro`,
    description: "Personalised Hindi & English voice and speech coaching with animated drills, audio guides, and 90-day progression.",
    offers: [
      { "@type": "Offer", name: "India Monthly", price: "79", priceCurrency: "INR", availability: "https://schema.org/InStock" },
      { "@type": "Offer", name: "India 3-Month", price: "200", priceCurrency: "INR", availability: "https://schema.org/InStock" },
      { "@type": "Offer", name: "India Yearly", price: "600", priceCurrency: "INR", availability: "https://schema.org/InStock" },
      { "@type": "Offer", name: "US Monthly", price: "4.99", priceCurrency: "USD", availability: "https://schema.org/InStock" },
      { "@type": "Offer", name: "US 3-Month", price: "11.99", priceCurrency: "USD", availability: "https://schema.org/InStock" },
      { "@type": "Offer", name: "US Yearly", price: "34.99", priceCurrency: "USD", availability: "https://schema.org/InStock" },
    ],
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="text-center">
        <span className="chip border-saffron-500/40 text-saffron-300">Honest, transparent pricing · zero trial traps</span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight">
          Start free. Go Pro from {plans.yearly.perMonth}.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-ink-300">
          {currency === "INR"
            ? "Choose ₹79/month, ₹200 for 3 months (the full 90-day course), or ₹600/year. Cancel anytime."
            : "Half the price of Vocal Image, Astound & Speeko — $4.99/mo, $11.99/3 months, or $34.99/year. Cancel anytime."}
        </p>

        {/* Currency Switcher */}
        <div className="mt-5 inline-flex rounded-xl border border-ink-700 bg-ink-900 p-1 text-sm">
          <button
            type="button"
            onClick={() => setCurrency("INR")}
            className={`rounded-lg px-4 py-1.5 font-semibold transition ${
              currency === "INR" ? "bg-saffron-500 text-ink-950" : "text-ink-300 hover:text-ink-100"
            }`}
          >
            🇮🇳 India (INR)
          </button>
          <button
            type="button"
            onClick={() => setCurrency("USD")}
            className={`rounded-lg px-4 py-1.5 font-semibold transition ${
              currency === "USD" ? "bg-saffron-500 text-ink-950" : "text-ink-300 hover:text-ink-100"
            }`}
          >
            🇺🇸 US &amp; Global (USD)
          </button>
        </div>
      </div>

      {/* 3-Tier Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {(["monthly", "quarterly", "yearly"] as const).map((t) => {
          const p = plans[t];
          const featured = t === "quarterly";
          return (
            <div
              key={t}
              className={`card flex flex-col justify-between ${featured ? "border-saffron-500 bg-saffron-500/10" : ""}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-400">{p.label}</span>
                  {p.badge && <span className="rounded-full bg-teal-glow/15 px-2 py-0.5 text-[10px] font-bold text-teal-glow">{p.badge}</span>}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold">{p.display}</span>
                  <span className="text-sm text-ink-400">{p.period}</span>
                </div>
                <div className="mt-1 text-xs text-saffron-300">Works out to {p.perMonth}</div>
              </div>
              <Link to="/account" className={`mt-5 w-full ${featured ? "btn-primary" : "btn-ghost"}`}>
                Choose {p.label}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="card flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-ink-400">Free Forever</div>
            <div className="mt-2 text-4xl font-extrabold">{currency === "INR" ? "₹0" : "$0"}</div>
            <p className="mt-1 text-sm text-ink-400">No card required.</p>
            <ul className="mt-5 space-y-2 text-sm text-ink-300">
              <li>✓ Free Pitch, Volume &amp; Breath tools + shareable PNG cards</li>
              <li>✓ Free 5-min Quick Warm-up (no sign-up)</li>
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
              <p className="mt-2 text-sm text-ink-300">Enjoy full access to your 90-day program and all 71 drills.</p>
              <Link to="/app" className="btn-primary mt-5 w-full">Go to Today</Link>
            </div>
          ) : (
            <UpgradeCard currencyOverride={currency} defaultTier="quarterly" />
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
              <th className="py-2 pl-4 font-medium text-saffron-300">Pro (from {plans.yearly.perMonth})</th>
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
    </main>
  );
}
