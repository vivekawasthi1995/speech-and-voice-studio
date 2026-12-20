import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/account";
import { GoogleButton, UpgradeCard, useAccess } from "~/components/Access";
import { downloadDailyReminderIcs } from "~/lib/calendar";
import { isMockAuth, isMockPayments } from "~/lib/mock";
import { cancelSubscription } from "~/lib/payments";
import { useStore } from "~/lib/store";
import { signOut } from "~/lib/supabase";
import { flush, refreshEntitlement } from "~/lib/sync";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Account | Speech & Voice Studio" }, { name: "robots", content: "noindex" }];
}

export default function Account() {
  const { signedIn, pro, user } = useAccess();
  const entitlement = useStore((s) => s.entitlement);
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const resetProgram = useStore((s) => s.resetProgram);
  const profile = useStore((s) => s.profile);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Account</h1>
        {(isMockAuth() || isMockPayments()) && (
          <span className="chip border-saffron-500/40 text-saffron-300">Demo mocks active</span>
        )}
      </div>

      {/* Auth */}
      <div className="card space-y-3">
        {signedIn ? (
          <>
            <div className="flex items-center gap-3">
              {user?.user_metadata?.avatar_url ? (
                <img src={user.user_metadata.avatar_url} alt="" className="h-11 w-11 rounded-full" referrerPolicy="no-referrer" />
              ) : (
                <div className="grid h-11 w-11 place-items-center rounded-full bg-saffron-500/20 font-bold text-saffron-300">
                  {(user?.email ?? "U")[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{user?.user_metadata?.full_name ?? "Signed in"}</div>
                <div className="truncate text-xs text-ink-400">{user?.email}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="btn-ghost flex-1 py-2 text-xs"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setMsg(null);
                  await flush();
                  await refreshEntitlement();
                  setMsg("Synced.");
                  setBusy(false);
                }}
              >
                Sync now
              </button>
              <button
                className="btn-ghost flex-1 py-2 text-xs text-ink-300"
                onClick={() => signOut()}
              >
                Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="font-semibold">Sign in to sync your progress</h2>
            <p className="text-sm text-ink-300">Your streak, calendar, custom routines and target bank stay safe across devices.</p>
            <GoogleButton next="/account" />
          </>
        )}
      </div>

      {/* Subscription / Plan */}
      {pro ? (
        <div className="card space-y-3 border-teal-glow/40 bg-teal-glow/5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-glow">Pro Active</span>
            <span className="chip border-teal-glow/40 text-teal-glow">All 71 drills unlocked</span>
          </div>
          <p className="text-sm text-ink-300">
            {entitlement.proUntil
              ? `Access active until ${new Date(entitlement.proUntil).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" })}.`
              : "Your Pro subscription is active."}
          </p>
          <div className="flex gap-2">
            <button
              className="btn-ghost flex-1 py-2 text-xs"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await refreshEntitlement();
                setMsg("Status refreshed.");
                setBusy(false);
              }}
            >
              Refresh status
            </button>
            <button
              className="btn-ghost flex-1 py-2 text-xs text-red-300"
              disabled={busy}
              onClick={async () => {
                if (!window.confirm("Cancel renewal at the end of the current billing cycle?")) return;
                setBusy(true);
                try {
                  await cancelSubscription();
                  setMsg("Subscription cancelled. Access continues until the end of this billing period.");
                } catch (e) {
                  setMsg((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Cancel renewal
            </button>
          </div>
        </div>
      ) : (
        <UpgradeCard />
      )}

      {msg && <p className="text-center text-xs text-teal-glow">{msg}</p>}

      {/* Preferences */}
      <div className="card space-y-3">
        <h2 className="font-semibold">Practice preferences</h2>
        <label className="flex items-center justify-between text-sm">
          <span>Gentle sound cues (breath &amp; timer)</span>
          <input
            type="checkbox"
            className="h-4 w-4 accent-saffron-500"
            checked={prefs.sound}
            onChange={(e) => setPrefs({ sound: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between text-sm">
          <span>Vibration feedback on transitions</span>
          <input
            type="checkbox"
            className="h-4 w-4 accent-saffron-500"
            checked={prefs.vibrate}
            onChange={(e) => setPrefs({ vibrate: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>
            Quiet / Shared-Room Mode
            <span className="block text-[11px] text-ink-400">Swaps loud projection drills for quiet breath, humming &amp; articulation</span>
          </span>
          <input
            type="checkbox"
            className="h-4 w-4 shrink-0 accent-saffron-500"
            checked={!!prefs.quietMode}
            onChange={(e) => setPrefs({ quietMode: e.target.checked })}
          />
        </label>
        <div className="flex items-center justify-between text-sm">
          <span>Hindi passage script</span>
          <div className="flex gap-1">
            {(["devanagari", "romanized"] as const).map((sc) => (
              <button
                key={sc}
                className={`rounded-lg border px-2.5 py-1 text-xs capitalize ${
                  prefs.script === sc ? "border-saffron-500 bg-saffron-500/15 text-saffron-300" : "border-ink-700 text-ink-400"
                }`}
                onClick={() => setPrefs({ script: sc })}
              >
                {sc === "devanagari" ? "देवनागरी" : "Roman"}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-ink-800 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <div className="font-medium">Daily practice reminder</div>
              <div className="text-[11px] text-ink-400">Add a recurring daily block to Google / Apple Calendar (.ics)</div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                aria-label="Daily reminder time"
                className="rounded-lg border border-ink-700 bg-ink-900 px-2 py-1 text-xs text-ink-100"
                value={prefs.reminderTime || "07:30"}
                onChange={(e) => setPrefs({ reminderTime: e.target.value })}
              />
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-xs"
                onClick={() => {
                  downloadDailyReminderIcs(prefs.reminderTime || "07:30", profile?.minutesPerDay ?? 10);
                  setMsg("Calendar reminder (.ics) downloaded — tap it to add to your calendar.");
                }}
              >
                Add to Calendar (.ics)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Program Controls */}
      <div className="card space-y-2">
        <h2 className="font-semibold">Program controls</h2>
        <div className="grid grid-cols-2 gap-2">
          <Link to="/start" className="btn-ghost py-2 text-xs">Update goals</Link>
          <Link to="/plan" className="btn-ghost py-2 text-xs">View 90-day plan</Link>
        </div>
        {profile && (
          <button
            className="btn-quiet w-full text-xs text-red-400"
            onClick={() => {
              if (window.confirm("Reset your program back to Week 1? Your past session history will be kept.")) {
                resetProgram();
                setMsg("Program reset to Week 1.");
              }
            }}
          >
            Reset program to Week 1
          </button>
        )}
      </div>

      {/* Links */}
      <div className="card flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-400">
        {signedIn && pro && <Link to="/exercises" className="font-semibold text-saffron-300 hover:underline">Exercise bank (71 drills)</Link>}
        <Link to="/help" className="hover:text-ink-200">Help &amp; FAQ</Link>
        <Link to="/contact" className="hover:text-ink-200">Contact us</Link>
        <Link to="/privacy" className="hover:text-ink-200">Privacy</Link>
        <Link to="/terms" className="hover:text-ink-200">Terms</Link>
        <Link to="/refund-policy" className="hover:text-ink-200">Refund policy</Link>
      </div>
    </div>
  );
}
