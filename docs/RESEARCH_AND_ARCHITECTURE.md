# Voice & Speech Studio — Research Findings & Architecture

> Companion to `CODING_AGENT_HANDOFF.md` (content spec) and `PROJECT_TRACKER.md` (live status).
> Date: 2026-12-20

---

## 1. Research — answers to the open questions

### 1.1 Does the exercise bank already carry language / profession / level?
Yes. Every one of the 71 exercises in `voice_speech_exercise_bank.json` has:
- `language_priority` — `Hindi (P0)` (21), `English (P1)` (4), `Both (P0/P1)` (46)
- `target_professions[]` — Stage Actor, Screen Actor, Conference Speaker, Voiceover, Podcaster/RJ, Teacher, Lawyer … + `All Performers`
- `difficulty` — Beginner (40), Intermediate (28), Advanced (3)

So no re-tagging was needed. Gap: the bank has only **3 Advanced** drills. Expert level is
reached by *progressing the parameters* (breath ratios, sustain seconds, tempo, projection
distance) rather than by swapping in new drills — this matches how voice pedagogy actually works.

### 1.2 Does the routine algorithm include weekly progression?
Yes (`routine_engine.py`): scoring → safety filter → 7-phase sequencer → exact time allocator →
13-week curriculum (Foundation W1–4, Expansion W5–8, Mastery W9–13) → **Expert Maintenance Mode**
after 90 days (6-day rotation = the "standard routine after the course").

**Changes we make while porting to TypeScript** (to match the product brief):
| Area | Python reference | Web app |
|---|---|---|
| Week advance | `completed_sessions // 6` (assumes 6 days/week) | Calendar week (7 days) **gated by adherence**: advance if ≥ 60 % of committed days were done, otherwise repeat the week. Honors "progress every 7 days" for any 1–7 days/week commitment. |
| First drill | Release phase | **Nadi Shodhana (PRN-01 / PRN-02 by stage) is always the first drill** (relaxation + breathing), per founder preference. |
| Inputs | Mic diagnostics D1–E6 | Quick 1–10 **self-ratings** per focus area (onboarding) + optional diagnostics at checkpoints (Phase 2). |
| Professions | 5 | 8 (added Teacher/Trainer, Student/Interview, Content creator/Other) mapped onto weight tables. |
| Budgets | 5…60 | Same tiers + `7` min free "Quick Warm-up". |

### 1.3 Onboarding (≤ 4 questions + self-rating + commitment)
1. **What do you do?** (profession — 8 options)
2. **Why are you practising?** (goal: audition/role, stage show, talks & meetings, podcast/VO, confidence/everyday)
3. **What do you want to fix?** (pick 1–3 focus areas: clarity, deep voice, pitch, breath/long sentences, expression & emphasis, stamina) → each gets a **1–10 self-rating** slider ("10 = expert, clear even at fast pace").
4. **Which language do you practise in?** Hindi / English / both.
5. Commitment: **minutes/day** (5–60) and **days/week** (1–7). Optional safety checkboxes (hypertension, pregnancy, asthma, TMJ, cervical, hoarseness).

### 1.4 Skill level & improvement model (the "grading algorithm")
Evidence used:
- **Power law of practice / diminishing returns** — fast early gains that decelerate; benefit per extra minute falls off (motor-learning literature; speech-therapy dosage studies).
- **Distributed > massed practice** — 3–6 short sessions/week beat one long session.
- **Vocal Function Exercises** — measurable change in ~6 weeks at twice-daily dose; low doses produce little change.
- **Voice/speech therapy programs** (LSVT LOUD: 16 sessions/4 weeks; VFE: 6 weeks) show meaningful change in 4–6 weeks of regular practice.

**Model** (per focus area, score `S` on 0–100; self-rating × 10 gives `S₀`):

```
W        = minutes/day × days/week                       (weekly dose)
dose     = 1 − e^(−W / 106)                              (diminishing returns)
freq     = min(1, days/6)^0.35                           (distributed-practice factor)
g        = 0.22 × dose × freq                            (weekly gap-closing rate)
S(week+1) = S + g × (100 − S)                            (exponential approach to mastery)
```

Calibration: the reference dose **20 min × 6 days** gives `g ≈ 0.149`, which **halves the gap in ~30 days**
(founder target: "50 % of the problem fixed in 30 days") and closes ~88 % of it by day 90.

**Levels:** Beginner `S < 50` · Intermediate `50 ≤ S < 80` · Expert `S ≥ 80`.

| Start | Commitment | After 30 days | After 90 days |
|---|---|---|---|
| Beginner (S=30) | 20 min × 6 d | ≈ 65 → Intermediate | ≈ 91 → Expert |
| Intermediate (S=60) | 20 min × 6 d | ≈ 80 → Expert | ≈ 95 |
| Beginner (S=30) | 5 min × 5 d | ≈ 42 (Beginner+) | ≈ 60 → Intermediate |
| Beginner (S=30) | 60 min × 7 d | ≈ 75 | ≈ 97 |

Weekly improvement shown to the user = points gained that week (e.g. "+3 %/week" at 5×5, "+10 %/week" at 20×6, week 1).
Real progress uses **actual** logged minutes/days (not the promise) and is **re-anchored** by self re-ratings at
checkpoints (day 30 / 60 / 90). Always labelled "estimate — not a medical claim".

### 1.5 Payments — Razorpay
- **Razorpay Subscriptions**: create a monthly Plan (₹79 = `7900` paise) once in the dashboard → backend creates a
  `subscription` per user → Checkout opens with `subscription_id` → verify `razorpay_signature`
  (HMAC-SHA256 of `payment_id|subscription_id` with key secret) → **webhook** (`subscription.activated`,
  `subscription.charged`, `subscription.halted`, `subscription.cancelled`) verified with HMAC-SHA256 of the **raw body**
  using the webhook secret; the webhook is the source of truth for `pro_until`.
- Requires Subscriptions to be enabled on the Razorpay account (UPI AutoPay / cards / e-mandate). Fallback documented: one-time 30-day pass order.

### 1.6 Auth
Supabase Auth with **Google** provider (OAuth redirect flow — works in installed PWAs on Android; on iOS the redirect
opens in the standalone window). Guests use the app with local storage; signing in merges local progress into the account.

### 1.7 Scale (10k DAU, ~500 concurrent)
Exercise and passage banks ship **bundled in the frontend** (offline-first, zero DB reads). DB writes are tiny
(1 session log per practice). This is comfortably inside Supabase Free/Pro + a CDN-hosted static site.

### 1.8 SEO, analytics, monitoring
- **SEO:** prerendered static HTML for public pages (home, pricing, exercises library, about, help), unique titles/descriptions,
  Open Graph, JSON-LD (`WebApplication`, `FAQPage`), `sitemap.xml`, `robots.txt`, Hindi + English keyword copy, fast LCP.
- **Analytics:** Cloudflare Web Analytics (free, cookieless, Core Web Vitals) + optional GA4; Google Search Console for ranking.
- **Errors & performance:** Sentry (free tier) for JS errors + `web-vitals` (LCP, INP, CLS) reported to analytics.
  All keys are env-driven so they can be switched on without code changes.

---

## 2. Architecture

```mermaid
flowchart LR
  U["Phone / Desktop browser (installed PWA)"] --> CDN["Cloudflare (static assets + SPA)"]
  U -->|"Auth, session logs, routines"| SB["Supabase (Postgres + RLS + Auth Google)"]
  U -->|"Create subscription"| EF["Supabase Edge Functions"]
  EF --> RZ["Razorpay API"]
  RZ -->|"Webhooks"| EF
  EF --> SB
  U --> MON["Sentry + Web Analytics"]
```

| Layer | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript + Vite + React Router 7 (framework mode, `ssr:false` + prerender) | SPA app + prerendered SEO pages from one codebase |
| Styling | Tailwind CSS v4 | fast, small CSS |
| State | Zustand + `persist` (localStorage) | guest-first, offline |
| PWA | Web App Manifest + custom service worker, Wake Lock API, Web Audio cues, vibration | installable, timer keeps screen awake |
| Backend | Supabase (existing project *speech and voice studio*) | Auth, Postgres RLS, Edge Functions |
| Payments | Razorpay Subscriptions via Edge Functions | already used by founder |
| Hosting | Cloudflare Workers static assets (or Pages) | free, fast in India |

### Data model (Supabase)
- `profiles` (id = auth uid, onboarding answers, ratings, commitment, program_start, plan, pro_until)
- `session_logs` (user_id, started_at, duration_sec, routine_kind, routine_ref, program_week, exercise_ids, fatigue_0_10)
- `custom_routines` (user_id, name, items jsonb)
- `vocab_items` (user_id, kind word/twister/passage, language, text, notes)
- `checkpoints` (user_id, week, ratings jsonb)
- `subscriptions` (user_id, razorpay_subscription_id, status, current_end) — written only by Edge Functions

### Access model
| Feature | Guest | Signed-in free | Pro ₹79/mo |
|---|---|---|---|
| Onboarding + plan preview + projection | ✅ | ✅ | ✅ |
| Free Quick 5/7-min routine + timer | ✅ | ✅ | ✅ |
| Progress saved across devices, dashboard, calendar | local only | ✅ | ✅ |
| Personalized 90-day program + weekly progression | week 1 preview | week 1 preview | ✅ |
| Custom routines, vocabulary/twister/passage bank | — | 1 routine | ✅ unlimited |
