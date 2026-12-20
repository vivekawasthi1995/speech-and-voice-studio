import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const outDir = resolve(root, "build/client");
const envPath = resolve(root, ".env");

let siteUrl = process.env.VITE_SITE_URL ?? "https://voicestudio.example.com";
if (!process.env.VITE_SITE_URL && existsSync(envPath)) {
  const m = readFileSync(envPath, "utf8").match(/^VITE_SITE_URL=(.+)$/m);
  if (m?.[1]?.trim()) siteUrl = m[1].trim().replace(/\/$/, "");
}

// Public marketing, free viral voice tools, bilingual guides & legal routes.
// /exercises is private (Pro-only & backend-served) and explicitly excluded.
const staticPaths = [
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
];

const today = new Date().toISOString().slice(0, 10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticPaths
  .map(
    (p) =>
      `  <url><loc>${siteUrl}${p}</loc><lastmod>${today}</lastmod><changefreq>${
        p === "/" || p.startsWith("/tools") || p.startsWith("/guides") ? "weekly" : "monthly"
      }</changefreq></url>`,
  )
  .join("\n")}
</urlset>
`;

const robots = `User-agent: *
Allow: /
Disallow: /auth/
Disallow: /exercises
Disallow: /exercises/
Disallow: /app
Disallow: /plan
Disallow: /routines
Disallow: /vocab
Disallow: /progress
Disallow: /account

Sitemap: ${siteUrl}/sitemap.xml
`;

writeFileSync(resolve(outDir, "sitemap.xml"), xml, "utf8");
writeFileSync(resolve(outDir, "robots.txt"), robots, "utf8");
writeFileSync(resolve(outDir, "_redirects"), "/* /__spa-fallback.html 200\n", "utf8");
console.log(`[postbuild-seo] Wrote sitemap.xml (${staticPaths.length} URLs), robots.txt, and _redirects`);
