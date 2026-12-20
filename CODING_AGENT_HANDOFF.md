# Voice & Speech Coaching App — Coding Agent Handoff & Technical Specification

> **Purpose:** Complete architecture, data schema, scoring algorithm, 90-day progression curriculum, safety guardrails, and passage-rendering specification for building a bilingual (**Hindi P0 / English P1**) voice and speech training app for actors, stage performers, voiceover artists, and 30–60 minute conference speakers.

---

## 1. Package Manifest & File Purposes

All files live inside `voice_speech_app_kit/`:

| File | Format | Purpose & How to Use It |
| :--- | :--- | :--- |
| **`CODING_AGENT_HANDOFF.md`** | Markdown | Master specification and engineering guide (this file) for your coding agent. |
| **`voice_speech_exercise_bank.json`** | JSON | **Primary database seed.** Contains 71 deduplicated, source-verified exercises across 8 bottlenecks, 11 baseline self-diagnostic tests (`D1`–`D5` Hindi P0, `E1`–`E6` Universal/English P1), 4 canonical routine templates, 6 medical/physical safety screener auto-swap rules, and 10 Reddit/practitioner bottleneck mappings. |
| **`voice_speech_exercise_bank.csv`** | CSV (UTF-8 BOM) | Flat tabular export of all 71 exercises from `voice_speech_exercise_bank.json` for bulk Supabase CSV import, spreadsheet editing, or QA audits. |
| **`practice_passages_bank.json`** | JSON | **Formatted script & passage bank** linked directly to exercise IDs (`target_exercise_ids`). Includes Hindi P0 (Devanagari + Romanized) and English P1 passages for operative words, 3-way emotional subtext shifts (*Assertive / Accusatory / Suspicious*), Hindi phonology (*Nuqta*, retroflex, *Mahaprana*, *श-ष-स*, conjuncts), long-sentence single-breath sustain, and stage projection pyramids. |
| **`routine_engine.py`** | Python 3 (stdlib only) | **Executable reference implementation** of the routine-builder scoring engine, safety filter, canonical 7-phase sequencer, exact `5–60` minute time-budget allocator, 90-day session-based weekly progression, post-90-day Expert Maintenance Mode, and automatic passage injector. Port this logic directly to TypeScript/Node or run it as a Python microservice. |

---

## 2. Product Flow & Core User Journey

1. **Onboarding & Profile Setup**
   - Select **Profession**: `Stage Actor`, `Screen Actor`, `Conference Speaker`, `Voiceover`, `Podcaster / RJ`.
   - Select **Primary Language**: `Hindi (P0)` (default) or `English (P1)` (bilingual crossover supported automatically).
   - Select **Primary Bottlenecks** (multi-select, up to 2 primary + optional secondary):
     - `Pitch Control / Lowering Pitch`
     - `Deep Bass & Resonance`
     - `Word Clarity & Articulation`
     - `Sentence Emphasis & Prosody`
     - `Breath Support & Long Sentences`
     - `Vocal Stamina (30-60 min)`
     - `Tension Release & Warm-up`
     - `Vocal Cooldown & Recovery`
   - Complete **Safety Screener** (multi-select medical/physical flags that permanently auto-swap contraindicated exercises):
     - `hypertension_or_heart_condition`
     - `pregnancy_hernia_glaucoma_epilepsy`
     - `asthma_copd_or_cold_air`
     - `tmj_jaw_clicking`
     - `cervical_arthritis_or_vertigo`
     - `acute_hoarseness_or_vocal_fatigue`

2. **Quick Baseline Self-Diagnostics (Mic + Timer)**
   - **Hindi P0 Users (`D1`–`D5`):**
     - `D1`: Hindi Clarity Diagnostic Passage (count *Nuqta*, sibilant, retroflex, *Mahaprana*, conjunct fumbles).
     - `D2`: *Kharaj* Lowest Comfortable Note (semitone delta between habitual pitch and clean non-fry floor).
     - `D3`: Long-Sentence Breath Sustain + timed *Aakar* (`आ...`) hold.
     - `D4`: *Kaku* & *Balaghat* Prosody Test (stress-shift + *Viram* pause contrast + *Sākāṅkṣa → Nirākāṅkṣa*, scored `0–10`).
     - `D5`: Resonance & 3-Distance Projection Check (`0–3` passes).
   - **Universal / English P1 (`E1`–`E6`):**
     - `E1`: Maximum Phonation Time (MPT in seconds).
     - `E2`: `s/z` Ratio (flags `>= 1.40` for gentle SOVT + optional SLP/ENT caution).
     - `E3`: "Um-Hum" Comfortable Pitch Reset check.
     - `E4`: Vocal Fatigue Index (VFI Factor 1 cutoff `>= 24`).
     - `E5`: English Breath-Phrasing & Last-4-Words Sustain.
     - `E6`: English Articulation / Fumble Rate per 30s.

3. **Daily Time Budget Selection**
   - Supported discrete tiers: **`5, 10, 15, 20, 25, 30, 40, 50, 60` minutes**.
   - Users can change their daily time budget on any given day (e.g., 5 min before an audition, 30 min on rehearsal days) without breaking their 90-day progression.

4. **Timed Routine Player & Passage Teleprompter**
   - Displays exercises in strict physiological sequence (`1_release` → `7_cooldown`) with countdown timers, breath-ratio visual pacers (for *Nadi Shodhana*, *Bhramari*, *Dirgha*, *Ujjayi*), inline local mic recording for playback self-audits (`STM-09`), and formatted passage cards when `attached_passage_id` is present.

---

## 3. Data Schemas

### A. `voice_speech_exercise_bank.json`
Top-level keys:
- `metadata`: version, `total_exercises` (`71`), `total_diagnostics` (`11`), `routine_phase_order`, `notes_on_gaps`.
- `exercises[]`: Array of 71 objects:
  - `id` (`string`, unique, prefixed: `PRN-`, `PIT-`, `RES-`, `ART-`, `PRO-`, `BRTH-`, `STM-`, `REL-`, `CLD-`)
  - `name` (`string`) & `hindi_name` (`string`, Devanagari)
  - `language_priority` (`"Hindi (P0)" | "English (P1)" | "Both (P0/P1)"`)
  - `primary_bottleneck` (`string`) & `secondary_bottlenecks` (`string[]`)
  - `category` (`string`) & `routine_phase` (`"1_release" | "2_breath" | "3_resonance_sovt" | "4_pitch_range" | "5_articulation" | "6_applied_text" | "7_cooldown"`)
  - `target_professions` (`string[]`)
  - `difficulty` (`"Beginner" | "Intermediate" | "Advanced"`)
  - `min_duration_sec` (`number`) & `recommended_duration_min` (`number`)
  - `instructions` (`string`) & `exact_drill_text_or_ratios` (`string`)
  - `mechanism` (`string`) & `common_mistakes_and_safety` (`string`)
  - `contraindications` (`string[]`) & `safe_swap_id` (`string | null`)
  - `diagnostic_links` (`string[]`, e.g., `["D1", "E6"]`)
  - `source_name` (`string`) & `source_url` (`string`)
- `baseline_diagnostics[]`: 11 diagnostic test objects (`test_id`, `name`, `language`, `measures`, `prompt_text`, `romanized`, `scoring_and_routing`).
- `routine_templates[]`: 4 baseline templates (5, 10, 15, 30 min).
- `safety_screener_rules[]`: 6 rules (`flag`, `block_ids`, `swap_to`).
- `practitioner_bottlenecks_reddit[]`: 10 real-world user complaints mapped to root causes and exercise IDs.

### B. `practice_passages_bank.json`
Top-level keys:
- `metadata.formatting_legend`:
  - `**bold**` → Render as highlighted operative/stressed word (subtle pitch curve + vowel length, never shout).
  - `*italic*` → Render as muted/accent delivery cue, register direction, or subtext note.
  - `/` → Render as a 1-beat silent *Viram* / *Caesura* pause badge.
  - `//` → Render as a 2-beat silent diaphragmatic refill pause badge.
- `passages[]`: Array of passage objects containing:
  - `passage_id`, `language`, `target_exercise_ids[]`, `skill_focus`, `difficulty`, `duration_sec`, `delivery_cue`
  - Standard passages: `text_devanagari`, `text_romanized` (toggleable in UI), `text_english`, `operative_words[]`
  - 3-Way Subtext Shift passages (`PAS-HI-3TONE-01`, `PAS-HI-3TONE-02`, `PAS-EN-3TONE-01`): `base_sentence_*` + `variations[]` array (`tone`, `cue`, `formatted_devanagari` / `formatted_romanized` / `formatted_english`) covering **Assertive**, **Accusatory**, and **Suspicious** deliveries.

---

## 4. Routine-Builder Algorithm Specification (`routine_engine.py`)

### Step 1: Bottleneck Severity Vector (`compute_bottleneck_severities`)
For each of the 8 bottlenecks `b`:
```text
severity[b] = 0.55 * diagnostic_severity[b]
            + 0.30 * user_goal_priority[b]
            + 0.15 * profession_weight[profession][b]
```
Missing diagnostics default to neutral `0.40`.

### Step 2: Hard Safety Auto-Swap (`apply_safety_filter`)
Before ranking, remove all exercise IDs listed in `safety_screener_rules[flag].block_ids` for any active user safety flag. Never override safety rules even if a user manually selects a bottleneck.

### Step 3: Exercise Relevance Score (`score_exercise`, 0–100+ scale)
- `+45 * severity[primary_bottleneck]`
- `+15 * max(severity[secondary_bottlenecks])`
- `+20` if `language_priority` matches user primary language or `"Both (P0/P1)"` (else `+6`)
- `+10` if user profession or `"All Performers"` in `target_professions`
- `+10` if `difficulty` is unlocked for current curriculum stage (`+5` Intermediate boost in W5–W8, `+6` Advanced boost in W9–W13/Expert; `-25` penalty if above unlocked difficulty)
- `+12` in Expert Maintenance Mode if `primary_bottleneck` matches today's 6-day rotation theme
- `+6` if exercise is a pinned **Fundamental Anchor** (`REL-04`, `REL-01`, `PRN-01`, `PRN-07`, `PRN-03`, `STM-01`, `CLD-01`, `CLD-02`); otherwise `+8` if not done in the last 3 sessions (else `-6`) for weekly variety

### Step 4: Canonical 7-Phase Sequencing & Exact Time Allocator (`build_daily_routine`)
- Always emits exercises in strict physiological order:
  `1_release` → `2_breath` → `3_resonance_sovt` → `4_pitch_range` → `5_articulation` → `6_applied_text` → `7_cooldown`.
- Never schedules cold projection or speed twisters before physical release and breath.
- Budgets `>= 15` min always allocate `8%` to `7_cooldown`.
- Duration per drill is snapped to 15-second increments within `[min_duration_sec, recommended_duration_min * 60]` and any rounding remainder is absorbed into the highest-relevance block so `actual_total_min == daily_budget_min` exactly for all 9 tiers (`5, 10, 15, 20, 25, 30, 40, 50, 60`).

### Step 5: 90-Day Progressive Course & Post-90-Day Expert Maintenance
Tracked by **`completed_sessions`** (not calendar streak, targeting 5–6 sessions/week = 72–78 sessions over 90 days):
- **Weeks 1–4 (`foundation_w1_w4`, Sessions 1–24):** Beginner drills only; *Nadi Shodhana* `4-0-4 → 4-0-8` (no hold); *Aakar* `12–16s`; slow 60% accuracy-first diction; `2 → 10 ft` carry.
- **Weeks 5–8 (`expansion_w5_w8`, Sessions 25–48):** Beginner + Intermediate; *Nadi Shodhana* `4-4-4 → 4-8-8 → 6-12-12` (if cleared); *Aakar* `16–22s`; slow → natural → brisk twister ladder; `10 → 20 ft` projection.
- **Weeks 9–13 (`mastery_w9_w13`, Sessions 49–78):** Beginner + Intermediate + Advanced; *Nadi Shodhana* `6-12-12 → 8-12-12`; *Aakar* `22–30s+`; 30–40 word single-arc sustain; *Rasa-Svara* matrix; `50+ ft` *Dipana/Prasamana* pyramid.
- **Re-Diagnostic Checkpoints:** Triggered at Sessions `1`, `24` (~Day 30), `48` (~Day 60), and `72` (~Day 90) to re-compute bottleneck severities.
- **Expert Maintenance Mode:** Auto-activates when `completed_sessions >= 72` OR (`completed_sessions >= 36` and `max(severities) <= 0.30`). Rotates through a 6-day generalized maintenance split:
  1. Bass & *Kharaj* Depth
  2. Hindi *Nuqta* & Crisp Articulation
  3. Long-Sentence Breath & Phrasing
  4. *Kaku*, Operative Words & Subtext
  5. 60-Min Stamina & Stage Projection
  6. Full Integrated Performance & Blind Audit

---

## 5. Suggested Supabase Schema (for App Build)

- `user_profiles`: `id (uuid)`, `profession`, `primary_language`, `daily_budget_min`, `selected_bottlenecks (text[])`, `safety_flags (text[])`, `completed_sessions (int)`, `mode (text)`.
- `diagnostic_runs`: `id`, `user_id`, `session_number`, `scores_json (jsonb)`, `computed_severities (jsonb)`, `created_at`.
- `session_logs`: `id`, `user_id`, `session_number`, `budget_min`, `curriculum_stage`, `exercise_ids_completed (text[])`, `post_throat_fatigue_0_10 (int)`, `completed_at`.
- Seed `exercises` and `passages` either as bundled static JSON in the frontend (zero latency, offline-first) or as read-only Supabase tables.

---

## 6. Mandatory UI Disclaimers & Clinical Guardrails

- Display a brief non-diagnostic disclaimer on `E1` (MPT), `E2` (`s/z` ratio), and `E4` (VFI): these are self-tracking baselines, not medical diagnoses. If `s/z >= 1.40` or hoarseness persists >2 weeks, recommend consulting an ENT or Speech-Language Pathologist (SLP).
- Never advise whispering to "rest" a tired voice; guide users to gentle SOVT (`CLD-01`/`CLD-02`) or full vocal silence + room-temperature hydration.
- Surface `common_mistakes_and_safety` directly on every drill card before the timer starts.
