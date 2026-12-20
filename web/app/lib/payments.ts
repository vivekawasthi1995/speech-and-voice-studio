import { openMockRazorpay } from "~/components/MockRazorpayModal";
import { useAuth } from "./auth";
import { getMockSub, isMockPayments, setMockSub } from "./mock";
import { track } from "./monitoring";
import { ENV, PRICING, SITE, type BillingTier, type Currency } from "./site";
import { supabase } from "./supabase";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Razorpay checkout. Check your connection."));
    document.body.appendChild(s);
  });
}

export interface ProResult {
  plan: "free" | "pro";
  pro_until: string | null;
}

/** Starts a Monthly / 3-Month / Yearly Razorpay subscription (INR or USD), or Mock Modal when unconfigured. */
export async function startSubscription(tier: BillingTier = "monthly", currency: Currency = "INR"): Promise<ProResult> {
  const user = useAuth.getState().user;
  if (!user) throw new Error("Please sign in first.");
  const plan = PRICING[currency][tier];

  if (isMockPayments()) {
    track("begin_checkout", { value: plan.price, currency, tier, mock: true });
    const ok = await openMockRazorpay({ email: user.email, name: user.user_metadata?.full_name, tier, currency });
    if (!ok) throw new Error("dismissed");
    const proUntil = new Date(Date.now() + plan.days * 86400_000).toISOString();
    setMockSub({ plan: "pro", proUntil, status: "active" });
    track("purchase", { value: plan.price, currency, tier, transaction_id: `mock_${Date.now()}`, mock: true });
    return { plan: "pro", pro_until: proUntil };
  }

  const sb = supabase();
  if (!sb) throw new Error("Payments are not configured yet.");
  const { data: sess } = await sb.auth.getSession();
  if (!sess.session) throw new Error("Please sign in first.");

  track("begin_checkout", { value: plan.price, currency, tier });
  const { data, error } = await sb.functions.invoke("create-subscription", { body: { tier, currency } });
  if (error) throw new Error(error.message || "Could not start checkout");
  const { subscription_id, key_id } = data as { subscription_id: string; key_id: string };

  await loadCheckout();
  const sessUser = sess.session.user;

  return new Promise<ProResult>((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: key_id || ENV.razorpayKeyId,
      subscription_id,
      name: SITE.name,
      description: `Pro · ${plan.display}${plan.period}`,
      image: `${window.location.origin}/icons/icon-192.png`,
      prefill: { email: sessUser.email, name: sessUser.user_metadata?.full_name ?? "" },
      theme: { color: "#f59e0b" },
      handler: async (resp: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => {
        const { data: v, error: vErr } = await sb.functions.invoke("verify-subscription", { body: resp });
        if (vErr) return reject(new Error(vErr.message || "Verification failed"));
        track("purchase", { value: plan.price, currency, tier, transaction_id: resp.razorpay_payment_id });
        resolve(v as ProResult);
      },
      modal: { ondismiss: () => reject(new Error("dismissed")) },
    });
    rzp.on("payment.failed", (r) => {
      track("payment_failed", {});
      reject(new Error((r as { error?: { description?: string } }).error?.description ?? "Payment failed"));
    });
    rzp.open();
  });
}

export async function cancelSubscription(): Promise<void> {
  if (isMockPayments()) {
    const cur = getMockSub();
    setMockSub({ ...cur, status: "cancelled" });
    return;
  }
  const sb = supabase();
  if (!sb) return;
  const { error } = await sb.functions.invoke("cancel-subscription", { body: {} });
  if (error) throw new Error(error.message);
}
