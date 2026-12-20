export type BillingTier = "monthly" | "quarterly" | "yearly";
export type Currency = "INR" | "USD";

export interface PlanOption {
  tier: BillingTier;
  label: string;
  period: string;
  price: number;
  display: string;
  perMonth: string;
  badge?: string;
  days: number;
}

export const PRICING: Record<Currency, Record<BillingTier, PlanOption>> = {
  INR: {
    monthly: {
      tier: "monthly",
      label: "Monthly",
      period: "/month",
      price: 79,
      display: "₹79",
      perMonth: "₹79/mo",
      days: 31,
    },
    quarterly: {
      tier: "quarterly",
      label: "3 Months",
      period: "/3 months",
      price: 200,
      display: "₹200",
      perMonth: "₹67/mo",
      badge: "90-day course · Save 16%",
      days: 92,
    },
    yearly: {
      tier: "yearly",
      label: "Yearly",
      period: "/year",
      price: 600,
      display: "₹600",
      perMonth: "₹50/mo",
      badge: "Best value · Save 37%",
      days: 366,
    },
  },
  // Priced ~50% below US voice-coaching competitors ($10–13/mo, $70–130/yr)
  USD: {
    monthly: {
      tier: "monthly",
      label: "Monthly",
      period: "/month",
      price: 4.99,
      display: "$4.99",
      perMonth: "$4.99/mo",
      days: 31,
    },
    quarterly: {
      tier: "quarterly",
      label: "3 Months",
      period: "/3 months",
      price: 11.99,
      display: "$11.99",
      perMonth: "$4.00/mo",
      badge: "90-day course · Save 20%",
      days: 92,
    },
    yearly: {
      tier: "yearly",
      label: "Yearly",
      period: "/year",
      price: 34.99,
      display: "$34.99",
      perMonth: "$2.92/mo",
      badge: "Best value · Save 42%",
      days: 366,
    },
  },
};

/** Detects INR for Indian timezone/locale, USD for US & international visitors. */
export function detectCurrency(): Currency {
  if (typeof window === "undefined") return "INR";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    const lang = (navigator.language || "").toLowerCase();
    if (tz.includes("Kolkata") || tz.includes("Calcutta") || lang.endsWith("-in") || lang.startsWith("hi")) {
      return "INR";
    }
    return "USD";
  } catch {
    return "INR";
  }
}

export const SITE = {
  name: "Speech & Voice Studio", // placeholder brand — change here once finalised
  shortName: "Voice Studio",
  tagline: "Daily voice & speech riyaz for actors, speakers and creators",
  url: (import.meta.env.VITE_SITE_URL as string | undefined) ?? "https://voicestudio.example.com",
  priceInr: 79,
  supportEmail: "support@example.com",
};

export const ENV = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabaseKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined,
  razorpayKeyId: import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined,
  analyzerUrl: import.meta.env.VITE_ANALYZER_URL as string | undefined,
  sentryDsn: import.meta.env.VITE_SENTRY_DSN as string | undefined,
  ga4Id: import.meta.env.VITE_GA4_ID as string | undefined,
  cfBeaconToken: import.meta.env.VITE_CF_BEACON_TOKEN as string | undefined,
  mockThirdParty: String(import.meta.env.VITE_MOCK_THIRD_PARTY ?? "").toLowerCase() === "true",
};

/** Standard per-page meta for SEO (title, description, canonical, OG, Twitter). */
export function seo({ title, description, path = "/" }: { title: string; description: string; path?: string }) {
  const url = `${SITE.url}${path}`;
  const fullTitle = title.includes(SITE.name) ? title : `${title} | ${SITE.name}`;
  return [
    { title: fullTitle },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: SITE.name },
    { property: "og:title", content: fullTitle },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: `${SITE.url}/og-image.png` },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: fullTitle },
    { name: "twitter:description", content: description },
  ];
}
