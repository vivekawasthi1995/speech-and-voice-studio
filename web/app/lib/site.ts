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
