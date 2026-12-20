import type { Route } from "./+types/legal.refund";
import { SITE, seo } from "~/lib/site";

export function meta({}: Route.MetaArgs) {
  return seo({
    title: "Refund & Cancellation Policy",
    description: "Cancellation and refund terms for Speech & Voice Studio Pro subscriptions.",
    path: "/refund-policy",
  });
}

export default function RefundPolicy() {
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-relaxed text-ink-300">
      <h1 className="text-3xl font-extrabold text-ink-100">Refund &amp; Cancellation Policy</h1>
      <p className="text-xs text-ink-400">Last updated: December 20, 2026</p>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">1. Cancellations</h2>
        <p>You can cancel your ₹{SITE.priceInr}/month Pro subscription at any time from <b>Account → Cancel renewal</b>. No future billing cycles will be charged after cancellation. Your Pro access remains active until the end of the current paid billing period.</p>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold text-ink-100">2. Refunds</h2>
        <p>Because we offer a free 5-minute warm-up and a free 2-week starter routine before you subscribe, monthly subscription fees are generally non-refundable once the billing period has started.</p>
        <p>If you experience a duplicate charge or a technical billing error, email <a href={`mailto:${SITE.supportEmail}`} className="text-saffron-300 underline">{SITE.supportEmail}</a> within 7 days with your payment ID and Google account email, and we will refund the erroneous charge within 5–7 business days via Razorpay to the original payment method.</p>
      </section>
    </main>
  );
}
