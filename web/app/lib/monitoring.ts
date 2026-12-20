/**
 * Analytics + monitoring (all env-driven; no-ops when keys are absent).
 *  - Sentry: JS errors, failed requests, performance traces (lazy-loaded chunk).
 *  - GA4: page views + product events + Core Web Vitals.
 *  - Cloudflare Web Analytics: cookieless page views + CWV (beacon script).
 */
import { ENV } from "./site";

type SentryMod = typeof import("@sentry/react");
let sentry: SentryMod | null = null;
const queued: [unknown, Record<string, unknown> | undefined][] = [];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (import.meta.env.DEV) console.error("[reportError]", error, context);
  if (sentry) sentry.captureException(error, { extra: context });
  else if (ENV.sentryDsn) queued.push([error, context]);
}

export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", event, params);
  if (import.meta.env.DEV) console.debug("[track]", event, params);
}

export function trackPage(path: string) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", "page_view", { page_path: path, page_location: window.location.href });
}

function loadScript(src: string, attrs: Record<string, string> = {}) {
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  s.defer = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

let started = false;

export async function initMonitoring() {
  if (started || typeof window === "undefined") return;
  started = true;

  if (ENV.ga4Id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", ENV.ga4Id, { send_page_view: false });
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${ENV.ga4Id}`);
  }

  if (ENV.cfBeaconToken) {
    loadScript("https://static.cloudflareinsights.com/beacon.min.js", {
      "data-cf-beacon": JSON.stringify({ token: ENV.cfBeaconToken }),
    });
  }

  // Global error hooks (work even before Sentry finishes loading).
  window.addEventListener("error", (e) => reportError(e.error ?? e.message, { where: "window.onerror" }));
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason, { where: "unhandledrejection" }));

  // Core Web Vitals → GA4 (and Sentry measures its own via tracing).
  import("web-vitals").then(({ onCLS, onINP, onLCP, onFCP, onTTFB }) => {
    const send = (m: { name: string; value: number; rating: string; id: string }) =>
      track("web_vitals", {
        metric_name: m.name,
        value: Math.round(m.name === "CLS" ? m.value * 1000 : m.value),
        metric_rating: m.rating,
        metric_id: m.id,
        non_interaction: true,
      });
    onCLS(send);
    onINP(send);
    onLCP(send);
    onFCP(send);
    onTTFB(send);
  });

  if (ENV.sentryDsn) {
    const mod = await import("@sentry/react");
    mod.init({
      dsn: ENV.sentryDsn,
      environment: import.meta.env.MODE,
      integrations: [mod.browserTracingIntegration()],
      tracesSampleRate: 0.1,
      // Track failed Supabase / Razorpay requests too.
      tracePropagationTargets: [/^\//],
    });
    sentry = mod;
    queued.splice(0).forEach(([e, c]) => mod.captureException(e, { extra: c }));
  }
}

export function identify(userId: string | null) {
  sentry?.setUser(userId ? { id: userId } : null);
  if (userId) window.gtag?.("set", { user_id: userId });
}
