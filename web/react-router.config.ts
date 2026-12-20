import type { Config } from "@react-router/dev/config";

export default {
  // No runtime server: static hosting on a CDN. Only public marketing/legal pages are
  // pre-rendered for SEO; the exercise bank is private (Pro-only) and never pre-rendered.
  ssr: false,
  prerender: [
    "/",
    "/pricing",
    "/help",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/refund-policy",
  ],
} satisfies Config;
