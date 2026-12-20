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

const bank = JSON.parse(readFileSync(resolve(root, "app/data/exercises.json"), "utf8")) as {
  exercises: { id: string }[];
};

const staticPaths = [
  "/",
  "/pricing",
  "/exercises",
  ...bank.exercises.map((e) => `/exercises/${e.id.toLowerCase()}`),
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
        p === "/" || p === "/exercises" ? "weekly" : "monthly"
      }</changefreq></url>`,
  )
  .join("\n")}
</urlset>
`;

writeFileSync(resolve(outDir, "sitemap.xml"), xml, "utf8");
writeFileSync(resolve(outDir, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /auth/\n\nSitemap: ${siteUrl}/sitemap.xml\n`, "utf8");
writeFileSync(resolve(outDir, "_redirects"), "/* /__spa-fallback.html 200\n", "utf8");
console.log(`[postbuild-seo] Wrote sitemap.xml (${staticPaths.length} URLs), robots.txt, and _redirects`);
