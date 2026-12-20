import { useEffect, useState } from "react";
import { track } from "~/lib/monitoring";
import { useStore } from "~/lib/store";
import { IconClose } from "./icons";

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** "Add to Home Screen" prompt: native prompt on Android/Chrome, instructions on iOS Safari. */
export function InstallPrompt() {
  const dismissed = useStore((s) => s.dismissedInstall);
  const dismiss = useStore((s) => s.dismissInstall);
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(true);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setStandalone(isStandalone);
    const ua = navigator.userAgent;
    setIos(/iphone|ipad|ipod/i.test(ua) && !/crios|fxios/i.test(ua));
    const onBip = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
    };
    const onInstalled = () => track("pwa_installed");
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone || dismissed || (!evt && !ios)) return null;

  return (
    <div className="card relative flex items-start gap-3 border-teal-glow/30 bg-teal-glow/5">
      <div className="text-2xl">📲</div>
      <div className="flex-1 text-sm">
        <div className="font-semibold">Add to your home screen</div>
        {evt ? (
          <p className="text-ink-300">Open your daily riyaz in one tap, full-screen, even offline.</p>
        ) : (
          <p className="text-ink-300">
            In Safari tap <b>Share</b> <span aria-hidden>⎋</span> then <b>“Add to Home Screen”</b>.
          </p>
        )}
        {evt && (
          <button
            className="btn-primary mt-2 py-2"
            onClick={async () => {
              await evt.prompt();
              const choice = await evt.userChoice;
              track("pwa_install_prompt", { outcome: choice.outcome });
              setEvt(null);
              if (choice.outcome === "accepted") dismiss();
            }}
          >
            Install app
          </button>
        )}
      </div>
      <button aria-label="Dismiss" className="text-ink-400" onClick={dismiss}>
        <IconClose width={18} height={18} />
      </button>
    </div>
  );
}
