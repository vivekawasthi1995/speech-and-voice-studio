import { readFileSync } from "node:fs";
import type { Config } from "@react-router/dev/config";

const bank = JSON.parse(readFileSync("./app/data/exercises.json", "utf8")) as {
  exercises: { id: string }[];
};
const exercisePaths = bank.exercises.map((e) => `/exercises/${e.id.toLowerCase()}`);

export default {
  // No runtime server: static hosting on a CDN. Public pages are pre-rendered for SEO,
  // everything else is served by the SPA fallback (build/client/__spa-fallback.html).
  ssr: false,
  prerender: [
    "/",
    "/pricing",
    "/exercises",
    ...exercisePaths,
    "/help",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/refund-policy",
  ],
} satisfies Config;
