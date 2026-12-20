# Speech & Voice Studio

Bilingual (**Hindi P0 / English P1**) voice and speech training web app (installable PWA) for actors, voice-over artists, speakers, teachers, and creators.

## Features
- **Quick 4-question onboarding** + 1–10 self-ratings + daily/weekly time commitment + safety auto-swaps
- **Deterministic Routine Engine**: always starts with *Nadi Shodhana* breathing, follows strict 7-phase physiological ordering (`Release → Breath → Resonance/SOVT → Pitch → Articulation → Applied Text → Cool-down`), exact time allocation (`5–60 min`), 90-day weekly progression, and post-90-day 6-day Expert Maintenance Mode
- **Timed Practice Player**: per-drill countdown, animated breath/phonation pacer, passage teleprompter (Devanagari / Roman toggle), local-only mic self-recorder, wake lock, Web Audio cues, and throat fatigue guardrail
- **Dashboard & Analytics**: streak, last-7-days chart, 28-day calendar, usual practice time summary, Beginner → Intermediate → Expert level tracking, and Day 30 / 60 / 90 checkpoints
- **Custom Routines & Personal Bank**: build unlimited custom routines (daily, 1-hour, 3-min pre-audition drills) and save target Hindi/English words, tongue twisters, and passages with an inline timer
- **SEO & PWA**: 80 pre-rendered public pages (including 71 individual exercise pages), JSON-LD, `sitemap.xml`, offline service worker, and Android/iOS home-screen install support

## Quick Start (Local with Mocks)

Third-party services (Google Sign-In & Razorpay Checkout) are mocked locally when `VITE_MOCK_THIRD_PARTY=true` so every flow works out of the box without external credentials.

```bash
cd web
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

## Tests

```bash
cd web
npm run typecheck         # TypeScript strict check
npm run test:engine       # Routine engine & progress model self-test
npm run test:integration  # Vitest integration tests (engine, safety, weekly progression, store)
npm run test:e2e          # Playwright mobile end-to-end tests
```

## Production Setup
1. Set `VITE_MOCK_THIRD_PARTY=false` and configure Google OAuth in Supabase (`Authentication → Providers → Google`).
2. Add Razorpay secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, `RAZORPAY_WEBHOOK_SECRET`) to Supabase Edge Functions (`web/supabase/functions/`).
3. Optional free-tier pronunciation server: deploy `analyzer/` to **Hugging Face Spaces** (Docker SDK, free 2 vCPU / 16 GB RAM) or **Modal** (`modal deploy analyzer/modal_app.py`, $30/mo free credit) and set `VITE_ANALYZER_URL` in `web/.env`. Acoustic metrics (pitch, sustain, volume drop) already run 100% locally in the browser at ₹0 cost.
4. Run `npm run build` in `web/` and deploy via Cloudflare Workers (`npx wrangler deploy`).

## Docs
- [Research & Architecture](docs/RESEARCH_AND_ARCHITECTURE.md)
- [Project Tracker](PROJECT_TRACKER.md)
- [Content & Algorithm Spec](CODING_AGENT_HANDOFF.md)
