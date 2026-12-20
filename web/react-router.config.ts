import type { Config } from "@react-router/dev/config";

export default {
  // Static hosting on CDN. Public landing, viral voice tools, bilingual guides & legal pages
  // are pre-rendered for SEO; the 71-exercise bank is backend-only (Pro-gated) and never pre-rendered.
  ssr: false,
  prerender: [
    "/",
    "/tools",
    "/tools/voice-pitch",
    "/tools/volume-meter",
    "/tools/breath-pace",
    "/guides",
    "/guides/deep-voice-naturally",
    "/guides/hindi-nuqta-pronunciation-guide",
    "/guides/stop-mumbling-in-interviews",
    "/guides/5-minute-pre-audition-warmup",
    "/guides/speak-for-60-minutes-without-losing-voice",
    "/guides/breath-control-long-sentences",
    "/pricing",
    "/help",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/refund-policy",
  ],
} satisfies Config;
