import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "~/lib/auth";
import { reportError } from "~/lib/monitoring";
import { startSubscription } from "~/lib/payments";
import { detectCurrency, PRICING, type BillingTier, type Currency } from "~/lib/site";
import { isPro, useStore } from "~/lib/store";
import { signInWithGoogle } from "~/lib/supabase";
import { IconLock } from "./icons";

export function useAccess() {
  const user = useAuth((s) => s.user);
  const entitlement = useStore((s) => s.entitlement);
  return { signedIn: !!user, pro: isPro(entitlement), user };
}

export function useCurrency() {
  const [currency, setCurrency] = useState<Currency>("INR");
  useEffect(() => {
    setCurrency(detectCurrency());
  }, []);
  return [currency, setCurrency] as const;
}

export function GoogleButton({ next, label = "Continue with Google" }: { next?: string; label?: string }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button
        className="btn w-full bg-white text-ink-950 hover:bg-ink-100"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            const target = next ?? loc.pathname + loc.search;
            const res = await signInWithGoogle(target);
            if (res.mock) {
              setBusy(false);
              if (target && target !== loc.pathname + loc.search) navigate(target);
            }
          } catch (e) {
            setErr((e as Error).message);
            reportError(e, { where: "signInWithGoogle" });
            setBusy(false);
          }
        }}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {busy ? "Opening Google…" : label}
      </button>
      {err && <p className="mt-2 text-xs text-red-400">{err}</p>}
    </div>
  );
}

export function SignInNudge({ title = "Save your progress", body }: { title?: string; body?: string }) {
  const { signedIn } = useAccess();
  if (signedIn) return null;
  return (
    <div className="card border-saffron-500/30 bg-gradient-to-br from-saffron-500/10 to-transparent">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-ink-300">
        {body ?? "Your practice is saved only on this device. Sign in free to keep your streak, calendar and progress safe across phones."}
      </p>
      <div className="mt-3">
        <GoogleButton />
      </div>
    </div>
  );
}

export function UpgradeCard({
  reason,
  defaultTier = "quarterly",
  currencyOverride,
}: {
  reason?: string;
  defaultTier?: BillingTier;
  currencyOverride?: Currency;
}) {
  const { signedIn } = useAccess();
  const [detectedCurrency, setDetectedCurrency] = useCurrency();
  const currency = currencyOverride ?? detectedCurrency;
  const [tier, setTier] = useState<BillingTier>(defaultTier);
  const setEntitlement = useStore((s) => s.setEntitlement);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const plans = PRICING[currency];
  const selected = plans[tier];

  return (
    <div className="card border-saffron-500/40 bg-gradient-to-br from-saffron-500/15 via-lotus-400/5 to-transparent">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-saffron-300">
          <IconLock width={18} height={18} />
          <span className="text-xs font-bold uppercase tracking-wider">Pro</span>
        </div>
        {!currencyOverride && (
          <div className="flex rounded-lg border border-ink-700 bg-ink-900 p-0.5 text-[11px]">
            {(["INR", "USD"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setDetectedCurrency(c)}
                className={`rounded-md px-2 py-0.5 font-semibold ${currency === c ? "bg-saffron-500 text-ink-950" : "text-ink-400"}`}
              >
                {c === "INR" ? "🇮🇳 INR" : "🇺🇸 USD"}
              </button>
            ))}
          </div>
        )}
      </div>

      <h3 className="mt-2 text-lg font-bold">Unlock your full 90-day program</h3>
      {reason && <p className="mt-1 text-sm text-ink-300">{reason}</p>}
      <ul className="mt-3 space-y-1 text-sm text-ink-300">
        <li>✓ 15–60 min daily routines &amp; full 90-day progression</li>
        <li>✓ Full 71-exercise bank with animated guides &amp; audio demos</li>
        <li>✓ Unlimited custom routines &amp; audition drills</li>
        <li>✓ Unlimited Hindi &amp; English word, twister &amp; passage bank</li>
      </ul>

      {/* 3-tier selector */}
      <div className="mt-4 grid grid-cols-3 gap-1.5">
        {(["monthly", "quarterly", "yearly"] as BillingTier[]).map((t) => {
          const p = plans[t];
          return (
            <button
              key={t}
              type="button"
              aria-pressed={tier === t}
              onClick={() => setTier(t)}
              className="option flex flex-col items-center p-2 text-center"
            >
              <span className="text-[10px] font-semibold text-ink-400">{p.label}</span>
              <span className="mt-0.5 text-base font-extrabold text-ink-100">{p.display}</span>
              <span className="text-[10px] text-saffron-300">{p.perMonth}</span>
            </button>
          );
        })}
      </div>
      {selected.badge && <p className="mt-1.5 text-center text-[11px] font-medium text-teal-glow">{selected.badge}</p>}

      <div className="mt-3">
        {signedIn ? (
          <button
            className="btn-primary w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setMsg(null);
              try {
                const r = await startSubscription(tier, currency);
                setEntitlement({ plan: r.plan, proUntil: r.pro_until });
                setMsg("You're Pro now. Happy riyaz! 🎉");
              } catch (e) {
                const m = (e as Error).message;
                if (m !== "dismissed") {
                  setMsg(m);
                  reportError(e, { where: "startSubscription" });
                }
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Opening Razorpay…" : `Go Pro · ${selected.display}${selected.period}`}
          </button>
        ) : (
          <GoogleButton label={`Sign in to go Pro · ${selected.display}${selected.period}`} />
        )}
        {msg && <p className="mt-2 text-sm text-ink-300">{msg}</p>}
        <p className="mt-2 text-center text-[11px] text-ink-400">
          {currency === "INR" ? "UPI / cards via Razorpay" : "Cards / international via Razorpay · 50% below US rivals"} · cancel anytime ·{" "}
          <Link to="/pricing" className="underline">details</Link>
        </p>
      </div>
    </div>
  );
}
