import { useEffect, useState } from "react";
import { PRICING, SITE, type BillingTier, type Currency } from "~/lib/site";

interface CheckoutRequest {
  email?: string;
  name?: string;
  tier: BillingTier;
  currency: Currency;
  resolve: (ok: boolean) => void;
}

let listener: ((req: CheckoutRequest | null) => void) | null = null;

/** Opens the mock Razorpay checkout dialog and resolves true on Pay or false on Cancel. */
export function openMockRazorpay(info: {
  email?: string;
  name?: string;
  tier: BillingTier;
  currency: Currency;
}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!listener) {
      resolve(true);
      return;
    }
    listener({ ...info, resolve });
  });
}

export function MockRazorpayModal() {
  const [req, setReq] = useState<CheckoutRequest | null>(null);
  const [method, setMethod] = useState<"upi" | "card">("upi");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    listener = setReq;
    return () => {
      listener = null;
    };
  }, []);

  if (!req) return null;

  const plan = PRICING[req.currency][req.tier];

  const close = (ok: boolean) => {
    const current = req;
    setReq(null);
    setProcessing(false);
    current.resolve(ok);
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-black/75 p-4 sm:place-items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Mock Razorpay Checkout"
    >
      <div className="card w-full max-w-sm space-y-4 border-saffron-500/50 bg-ink-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink-800 pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-saffron-300">Razorpay · Mock Mode</div>
            <div className="font-bold">
              {SITE.name} Pro ({plan.label})
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-extrabold text-saffron-400">{plan.display}</div>
            <div className="text-[10px] text-ink-400">{plan.period}</div>
          </div>
        </div>

        {req.email && (
          <div className="rounded-xl bg-ink-800/70 px-3 py-2 text-xs text-ink-300">
            Account: <b className="text-ink-100">{req.email}</b>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            className="option p-2.5 text-center font-semibold"
            aria-pressed={method === "upi"}
            onClick={() => setMethod("upi")}
          >
            {req.currency === "INR" ? "UPI / AutoPay" : "Apple / Google Pay"}
          </button>
          <button
            type="button"
            className="option p-2.5 text-center font-semibold"
            aria-pressed={method === "card"}
            onClick={() => setMethod("card")}
          >
            Card (Mock)
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-ink-400">
          Third-party payment mock is active. Clicking pay below simulates a verified {plan.label.toLowerCase()} subscription ({plan.display}) with zero real billing.
        </p>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            className="btn-primary w-full"
            disabled={processing}
            onClick={() => {
              setProcessing(true);
              window.setTimeout(() => close(true), 200);
            }}
          >
            {processing ? "Authorising…" : `Pay ${plan.display} (Simulate Success)`}
          </button>
          <button type="button" className="btn-ghost w-full py-2 text-xs" disabled={processing} onClick={() => close(false)}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
