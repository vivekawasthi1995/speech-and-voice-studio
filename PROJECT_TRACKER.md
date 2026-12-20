# Voice & Speech Studio — Project Tracker

> Single source of truth for what is done and what is pending. Update on every change.
> Legend: ✅ done · 🟡 in progress · ⬜ pending · ⏸ blocked (needs founder input)

Docs: [Research & Architecture](docs/RESEARCH_AND_ARCHITECTURE.md) · [Content spec](CODING_AGENT_HANDOFF.md)

## Phase 0 — Research & planning
- ✅ Audit exercise bank (language / profession / difficulty tags already present)
- ✅ Audit routine engine (weekly progression + 90-day + maintenance already present)
- ✅ Improvement / level model researched & calibrated
- ✅ Architecture, access model, data model

## Phase 1 — P0 core web app (PWA)
- ✅ Scaffold React Router 8 + Vite + TS + Tailwind in `web/`
- ✅ PWA: manifest (`manifest.webmanifest`), icons (`icon.svg`, 192, 512, maskable, apple-touch-icon), `og-image.png`, service worker (`sw.js` offline), install prompt (Android + iOS hint)
- ✅ Bundle exercise + passage data, TypeScript routine engine port (+ Nadi Shodhana first, weekly adherence gate)
- ✅ Progress model (levels, weekly projection, 30/90-day forecast)
- ✅ Onboarding: 4 questions + 1–10 ratings + time/day + days/week + safety flags
- ✅ Plan screen (`/plan`): interactive commitment simulator, 13-week projection chart, weekly targets, schedule, post-90-day maintenance info
- ✅ Routine player (`/practice`): per-drill countdown, animated breath pacer (inhale/hold/exhale/voice/rest), passage teleprompter (Devanagari/Roman toggle), attached personal vocab, local mic self-recorder, wake lock, Web Audio cues & haptics, fatigue check-in + vocal-care guardrail
- ✅ Free Quick routine (5 / 7 min) without sign-in
- ✅ Dashboard (`/progress`): streak, last-7-days bar chart, 28-day calendar, usual practice time summary, level progress bars, recent sessions
- ✅ Custom routines builder (`/routines`, `/routines/:id`): starter templates, multiple routines, search 71 exercises + custom blocks, per-drill timers, reorder, attach vocab
- ✅ Personal vocabulary / tongue-twister / passage bank (`/vocab`): Hindi & English, filters, starter chips, inline practice timer + mic self-recorder
- ✅ Exercise bank (`/exercises`, `/exercises/:id`): private Pro-only searchable/filterable directory + 71 individual exercise pages (gated behind signed-in + Pro; excluded from pre-render, `sitemap.xml`, and disallowed in `robots.txt`)

## Phase 1b — Accounts, sync & payments
- ✅ Supabase schema + RLS migration (`web/supabase/migrations/20261220000000_core_schema.sql`) applied to project `ktbypavmcgxmegqpgxmp` (+ `handle_new_user` execute revoked from anon/authenticated)
- ✅ Google sign-in (Supabase Auth PKCE + `/auth/callback`) + guest → account data merge (`sync.ts`)
- ✅ Cloud sync of profile, sessions, routines, vocab, checkpoints
- ✅ Razorpay ₹79/month subscription: Edge Functions `create-subscription`, `verify-subscription`, `cancel-subscription`, `razorpay-webhook` written in `web/supabase/functions/` and deployed (`ACTIVE`) to `ktbypavmcgxmegqpgxmp`
- ✅ Pro gating (15–60 min daily routines, personalized program Weeks 3–13 + Maintenance, full 71-exercise bank, unlimited custom routines, unlimited vocab bank; Free includes 5-min quick warm-up + 2-week 5–10 min starter routine)
- ⏸ Founder: Configure Google OAuth client ID/secret in Supabase Dashboard → Authentication → Providers → Google
- ⏸ Founder: Set Edge Function secrets in Supabase (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, `RAZORPAY_WEBHOOK_SECRET`), set `VITE_RAZORPAY_KEY_ID` in `web/.env`, and register webhook URL `https://ktbypavmcgxmegqpgxmp.supabase.co/functions/v1/razorpay-webhook` in Razorpay Dashboard

## Phase 1c — SEO, analytics, monitoring (separate vertical)
- ✅ Pre-rendered 8 public URLs (`/`, `/pricing`, `/help`, `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`) + SPA fallback (`__spa-fallback.html`); `/exercises` excluded from pre-render/sitemap and disallowed in `robots.txt` to prevent scraping
- ✅ Per-page meta, canonical, OG tags, JSON-LD (`WebApplication`, `FAQPage`, `Product`, `ItemList`, `HowTo`), `sitemap.xml`, `robots.txt`, `_redirects`
- ✅ Cloudflare Workers Static Assets config (`web/wrangler.jsonc`, `web/worker.ts`)
- ✅ Cloudflare Web Analytics / GA4 (`VITE_CF_BEACON_TOKEN`, `VITE_GA4_ID`) + Sentry (`VITE_SENTRY_DSN`) + `web-vitals` wired (env-driven)
- ⏸ Founder: Set production domain (`VITE_SITE_URL`), deploy `web/` via Cloudflare Workers, verify in Google Search Console

## Phase 2 — Secondary
- ✅ Checkpoint re-ratings at Week 5 (~Day 30), Week 9 (~Day 60), Week 13 (~Day 90) (`Checkpoint.tsx` wired into `/app` and `estimateCurrentScores`)
- ✅ Help/FAQ, About, Contact us, Privacy, Terms, Refund & Cancellation pages (required for Razorpay live review)
- ✅ Voice & Pronunciation Check (`/voice-check` + `analyzer/`): 100% free in-browser DSP acoustic analyzer (pitch/Kharaj floor, sustain, pauses, end-of-phrase volume drop) + self-hosted open-source FastAPI service (`Allosaurus` + `eSpeak-ng` + `panphon` + `praat-parselmouth`) ready for ₹0-upfront deployment on Hugging Face Spaces (Docker, 16 GB RAM free) or Modal ($30/mo free credit)
- ⏸ Founder: Push `analyzer/` to a free Hugging Face Docker Space (or `modal deploy analyzer/modal_app.py`) and set `VITE_ANALYZER_URL` in `web/.env`
- ⬜ Practice reminders (push notifications)
- ⬜ Blog section
- ⬜ Full Hindi UI translation
- ⬜ Native app wrapper (Capacitor / TWA) later

## Change log
- 2026-12-20 — Research + architecture written; tracker created.
- 2026-12-20 — Complete Phase 1, 1b, 1c, checkpoints & legal/help pages implemented; Supabase schema applied & hardened; 4 Razorpay Edge Functions deployed; PWA icons/SW/manifest + Cloudflare Worker config added; `test:engine`, `typecheck`, and production build (80 pre-rendered SEO URLs + sitemap + SPA fallback) verified.
- 2026-12-20 — Added local third-party mocks (`VITE_MOCK_THIRD_PARTY=true` for Google Sign-In & interactive Mock Razorpay checkout), 10 Vitest integration tests, and 4 Playwright E2E test suites; verified full app running end-to-end and pushed to GitHub.
- 2026-12-21 — Merged Actor (Stage & Screen) and Auditions/roles & live stage onboarding options; removed 3-option cap on focus areas (all 6 selectable); updated Free tier to 5–10 min/day for 2 weeks (15–60 min & 90-day course Pro); gated 71-exercise bank behind signed-in Pro + anti-crawl (`noindex`, `robots.txt`, removed from prerender/sitemap); updated & verified all 11 integration tests + 4 E2E suites.
- 2026-12-21 — Implemented combined free-tier Pronunciation & Voice Check (`/voice-check` + `analyzer/`): in-browser Web Audio DSP (pitch/Kharaj floor, sustain, pauses, volume drop) + open-source FastAPI service (`Allosaurus` + `eSpeak-ng` + `panphon` + `praat-parselmouth`) with Hugging Face Spaces Docker + Modal free-tier deploy configs; verified with 5 Python unit tests, 13 Vitest integration tests, and 5 Playwright E2E tests.
