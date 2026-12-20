import { useEffect } from "react";
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { MockRazorpayModal } from "./components/MockRazorpayModal";
import { useAuth } from "./lib/auth";
import { getMockSub, getMockUser, isMockAuth } from "./lib/mock";
import { identify, initMonitoring, reportError, trackPage } from "./lib/monitoring";
import { SITE } from "./lib/site";
import { useStore } from "./lib/store";
import { supabase } from "./lib/supabase";
import { flush, pullAndMerge, scheduleFlush, setSyncUser } from "./lib/sync";

export const links: Route.LinksFunction = () => [
  { rel: "manifest", href: "/manifest.webmanifest" },
  { rel: "icon", href: "/icons/icon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#0b0a12" />
        <meta name="application-name" content={SITE.shortName} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content={SITE.shortName} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function useAppBoot() {
  const location = useLocation();

  useEffect(() => {
    initMonitoring();
    Promise.resolve(useStore.persist.rehydrate()).then(() => {
      useAuth.getState().set({ hydrated: true });
      useStore.getState().advanceWeekIfDue();
    });

    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch((e) => reportError(e, { where: "sw.register" }));
    }

    if (isMockAuth()) {
      const applyMock = (user: ReturnType<typeof getMockUser>) => {
        useAuth.getState().set({ user, ready: true });
        setSyncUser(user?.id ?? null);
        identify(user?.id ?? null);
        if (user) {
          const sub = getMockSub();
          useStore.getState().setEntitlement({ plan: sub.plan, proUntil: sub.proUntil });
        } else {
          useStore.getState().setEntitlement({ plan: "free", proUntil: null });
        }
      };
      applyMock(getMockUser());
      const onMockAuth = (e: Event) => applyMock((e as CustomEvent).detail ?? null);
      window.addEventListener("vss:mock-auth", onMockAuth);
      return () => window.removeEventListener("vss:mock-auth", onMockAuth);
    }

    const sb = supabase();
    if (!sb) {
      useAuth.getState().set({ ready: true });
      return;
    }
    sb.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null;
      useAuth.getState().set({ user, ready: true });
      setSyncUser(user?.id ?? null);
      identify(user?.id ?? null);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      useAuth.getState().set({ user, ready: true });
      setSyncUser(user?.id ?? null);
      identify(user?.id ?? null);
      if (user && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        useAuth.getState().set({ syncing: true });
        // Wait for local store rehydration so guest data merges into the account.
        const run = () =>
          pullAndMerge(user.id)
            .catch((e) => reportError(e, { where: "pullAndMerge" }))
            .finally(() => useAuth.getState().set({ syncing: false }));
        if (useAuth.getState().hydrated) run();
        else setTimeout(run, 300);
      }
      if (event === "SIGNED_OUT") useStore.getState().setEntitlement({ plan: "free", proUntil: null });
    });

    const onSync = () => scheduleFlush();
    const onOnline = () => flush();
    window.addEventListener("vss:sync", onSync);
    window.addEventListener("online", onOnline);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("vss:sync", onSync);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  useEffect(() => {
    trackPage(location.pathname);
  }, [location.pathname]);
}

export default function App() {
  useAppBoot();
  return (
    <>
      <Outlet />
      <MockRazorpayModal />
    </>
  );
}

export function HydrateFallback() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-ink-600 border-t-saffron-500" />
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Something went wrong";
  let details = "An unexpected error occurred. Please refresh the page.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "Page not found" : "Error";
    details = error.status === 404 ? "The page you are looking for doesn't exist." : error.statusText || details;
  } else if (error instanceof Error) {
    if (typeof window !== "undefined") reportError(error, { where: "ErrorBoundary" });
    if (import.meta.env.DEV) {
      details = error.message;
      stack = error.stack;
    }
  }

  return (
    <main className="mx-auto max-w-lg p-6 pt-20 text-center">
      <h1 className="text-2xl font-bold">{message}</h1>
      <p className="mt-2 text-ink-300">{details}</p>
      <a href="/" className="btn-primary mt-6">
        Go home
      </a>
      {stack && (
        <pre className="mt-6 overflow-x-auto rounded-xl bg-ink-900 p-4 text-left text-xs">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
