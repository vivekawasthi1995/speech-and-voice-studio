"""
Voice & Speech Routine-Builder Engine (Hindi P0 / English P1)
-------------------------------------------------------------
Deterministic scoring, safety auto-swapping, canonical 7-phase sequencing,
90-day progressive curriculum (session-based, 5-6x/week), post-90-day
Expert Maintenance Mode, and automatic formatted passage injection.

Supported daily time budgets (minutes): 5, 10, 15, 20, 25, 30, 40, 50, 60.
Zero external dependencies (Python 3.9+ stdlib only).
"""

from __future__ import annotations
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any

VALID_BUDGETS = (5, 10, 15, 20, 25, 30, 40, 50, 60)

PHASE_ORDER = [
    "1_release",
    "2_breath",
    "3_resonance_sovt",
    "4_pitch_range",
    "5_articulation",
    "6_applied_text",
    "7_cooldown",
]

ALL_BOTTLENECKS = [
    "Pitch Control / Lowering Pitch",
    "Deep Bass & Resonance",
    "Word Clarity & Articulation",
    "Sentence Emphasis & Prosody",
    "Breath Support & Long Sentences",
    "Vocal Stamina (30-60 min)",
    "Tension Release & Warm-up",
    "Vocal Cooldown & Recovery",
]

# Profession baseline load weights (0.0 - 1.0)
PROFESSION_WEIGHTS: Dict[str, Dict[str, float]] = {
    "Stage Actor": {
        "Vocal Stamina (30-60 min)": 1.0,
        "Deep Bass & Resonance": 0.9,
        "Breath Support & Long Sentences": 0.9,
        "Word Clarity & Articulation": 0.85,
        "Sentence Emphasis & Prosody": 0.85,
        "Pitch Control / Lowering Pitch": 0.7,
        "Tension Release & Warm-up": 0.8,
        "Vocal Cooldown & Recovery": 0.8,
    },
    "Screen Actor": {
        "Sentence Emphasis & Prosody": 1.0,
        "Word Clarity & Articulation": 0.9,
        "Pitch Control / Lowering Pitch": 0.85,
        "Deep Bass & Resonance": 0.8,
        "Breath Support & Long Sentences": 0.7,
        "Tension Release & Warm-up": 0.75,
        "Vocal Stamina (30-60 min)": 0.55,
        "Vocal Cooldown & Recovery": 0.5,
    },
    "Conference Speaker": {
        "Vocal Stamina (30-60 min)": 1.0,
        "Breath Support & Long Sentences": 0.9,
        "Sentence Emphasis & Prosody": 0.9,
        "Pitch Control / Lowering Pitch": 0.85,
        "Deep Bass & Resonance": 0.8,
        "Word Clarity & Articulation": 0.8,
        "Vocal Cooldown & Recovery": 0.85,
        "Tension Release & Warm-up": 0.7,
    },
    "Voiceover": {
        "Word Clarity & Articulation": 1.0,
        "Deep Bass & Resonance": 0.95,
        "Sentence Emphasis & Prosody": 0.9,
        "Pitch Control / Lowering Pitch": 0.85,
        "Vocal Stamina (30-60 min)": 0.85,
        "Breath Support & Long Sentences": 0.8,
        "Vocal Cooldown & Recovery": 0.75,
        "Tension Release & Warm-up": 0.7,
    },
    "Podcaster / RJ": {
        "Deep Bass & Resonance": 0.95,
        "Word Clarity & Articulation": 0.95,
        "Vocal Stamina (30-60 min)": 0.9,
        "Sentence Emphasis & Prosody": 0.85,
        "Pitch Control / Lowering Pitch": 0.8,
        "Breath Support & Long Sentences": 0.75,
        "Vocal Cooldown & Recovery": 0.75,
        "Tension Release & Warm-up": 0.65,
    },
}

# Phase time share profiles per daily budget (values sum to 1.0)
# Short budgets (5-10 min) prioritize warm-up + core bottlenecks; >=15 min always include cooldown.
PHASE_BUDGET_SHARES: Dict[int, Dict[str, float]] = {
    5:  {"1_release": 0.20, "2_breath": 0.20, "3_resonance_sovt": 0.30, "4_pitch_range": 0.00, "5_articulation": 0.30, "6_applied_text": 0.00, "7_cooldown": 0.00},
    10: {"1_release": 0.15, "2_breath": 0.20, "3_resonance_sovt": 0.20, "4_pitch_range": 0.15, "5_articulation": 0.20, "6_applied_text": 0.10, "7_cooldown": 0.00},
    15: {"1_release": 0.12, "2_breath": 0.18, "3_resonance_sovt": 0.18, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.16, "7_cooldown": 0.08},
    20: {"1_release": 0.10, "2_breath": 0.18, "3_resonance_sovt": 0.18, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.18, "7_cooldown": 0.08},
    25: {"1_release": 0.10, "2_breath": 0.18, "3_resonance_sovt": 0.18, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.18, "7_cooldown": 0.08},
    30: {"1_release": 0.10, "2_breath": 0.18, "3_resonance_sovt": 0.17, "4_pitch_range": 0.12, "5_articulation": 0.16, "6_applied_text": 0.19, "7_cooldown": 0.08},
    40: {"1_release": 0.10, "2_breath": 0.18, "3_resonance_sovt": 0.17, "4_pitch_range": 0.12, "5_articulation": 0.15, "6_applied_text": 0.20, "7_cooldown": 0.08},
    50: {"1_release": 0.09, "2_breath": 0.18, "3_resonance_sovt": 0.17, "4_pitch_range": 0.12, "5_articulation": 0.15, "6_applied_text": 0.21, "7_cooldown": 0.08},
    60: {"1_release": 0.09, "2_breath": 0.18, "3_resonance_sovt": 0.16, "4_pitch_range": 0.12, "5_articulation": 0.15, "6_applied_text": 0.22, "7_cooldown": 0.08},
}

# Weekly progressive parameter upgrades (90-Day Course = 13 Weeks / ~72-78 sessions at 5-6x/week)
WEEKLY_PROGRESSIONS = {
    "foundation_w1_w4": {
        "weeks": (1, 4),
        "sessions": (1, 24),
        "allowed_difficulties": {"Beginner"},
        "nadi_shodhana_ratio": "4-0-4 (W1-W2) -> 4-0-8 (W3-W4, no retention)",
        "aakar_target_sec": "12-16s",
        "twister_tempo": "60% slow accuracy-first (zero rushing)",
        "projection_distance": "2 ft -> 10 ft",
    },
    "expansion_w5_w8": {
        "weeks": (5, 8),
        "sessions": (25, 48),
        "allowed_difficulties": {"Beginner", "Intermediate"},
        "nadi_shodhana_ratio": "4-4-4 (W5) -> 4-8-8 (W6-W7) -> 6-12-12 (W8, if cleared)",
        "aakar_target_sec": "16-22s",
        "twister_tempo": "Slow -> Natural -> 115% brisk (reset on 2 fumbles)",
        "projection_distance": "10 ft -> 15 ft -> 20 ft",
    },
    "mastery_w9_w13": {
        "weeks": (9, 13),
        "sessions": (49, 78),
        "allowed_difficulties": {"Beginner", "Intermediate", "Advanced"},
        "nadi_shodhana_ratio": "6-12-12 (W9-W10) -> 8-12-12 (W11-W13, if cleared)",
        "aakar_target_sec": "22-30s+",
        "twister_tempo": "Full performance clarity under brisk tempo & projection",
        "projection_distance": "2 ft -> 15 ft -> 50+ ft (Dipana 8/10 -> Prasamana 4/10)",
    },
    "expert_maintenance": {
        "weeks": (14, 999),
        "sessions": (79, 99999),
        "allowed_difficulties": {"Beginner", "Intermediate", "Advanced"},
        "nadi_shodhana_ratio": "8-12-12 (or preferred calm ratio 6-12-12 / 4-0-8)",
        "aakar_target_sec": "25-30s steady maintenance",
        "twister_tempo": "Performance-ready articulation & cold-read precision",
        "projection_distance": "Full auditorium 50+ ft + 60-min SOVT micro-resets",
    },
}

# 6-Day Rotating Focus for Post-90-Day Expert Maintenance Mode
EXPERT_6DAY_ROTATION = [
    ("Day 1 — Bass & Kharaj Depth", ["Deep Bass & Resonance", "Pitch Control / Lowering Pitch"]),
    ("Day 2 — Hindi Nuqta & Crisp Articulation", ["Word Clarity & Articulation"]),
    ("Day 3 — Long-Sentence Breath & Phrasing", ["Breath Support & Long Sentences"]),
    ("Day 4 — Kaku, Operative Words & Subtext", ["Sentence Emphasis & Prosody"]),
    ("Day 5 — 60-Min Stamina & Stage Projection", ["Vocal Stamina (30-60 min)", "Vocal Cooldown & Recovery"]),
    ("Day 6 — Full Integrated Performance & Blind Audit", ALL_BOTTLENECKS),
]

# Core fundamental anchor IDs kept consistent across weeks for muscle memory
FUNDAMENTAL_ANCHORS = {
    "1_release": ["REL-04", "REL-01"],
    "2_breath": ["PRN-01", "PRN-07"],
    "3_resonance_sovt": ["PRN-03", "STM-01"],
    "7_cooldown": ["CLD-01", "CLD-02"],
}


@dataclass
class UserProfile:
    profession: str = "Stage Actor"
    primary_language: str = "Hindi (P0)"  # "Hindi (P0)" or "English (P1)"
    daily_budget_min: int = 15
    completed_sessions: int = 0           # 0-78 for 90-day course; >=78 or cleared -> Expert Mode
    selected_bottlenecks: List[str] = field(default_factory=list)
    safety_flags: List[str] = field(default_factory=list)
    recent_exercise_ids: List[str] = field(default_factory=list)
    # Raw diagnostic scores (all optional; missing tests fall back to neutral 0.4)
    diagnostics: Dict[str, Any] = field(default_factory=dict)
    # Supported diagnostic keys:
    # d1_fumbles (int), d2_pitch_delta_semitones (float), d3_aakar_sec (float),
    # d4_prosody_score_10 (float), d5_resonance_passes_3 (int),
    # e1_mpt_sec (float), e2_sz_ratio (float), e4_vfi_f1 (int), e6_en_fumbles (int)


def compute_bottleneck_severities(user: UserProfile) -> Dict[str, float]:
    """Combine diagnostic metrics (55%), user goals (30%), and profession weights (15%)."""
    d = user.diagnostics
    diag_sev: Dict[str, List[float]] = {b: [] for b in ALL_BOTTLENECKS}

    # D1: Hindi Clarity fumbles
    if "d1_fumbles" in d:
        f = d["d1_fumbles"]
        diag_sev["Word Clarity & Articulation"].append(0.15 if f <= 1 else (0.55 if f <= 4 else 0.95))
    # E6: English fumbles
    if "e6_en_fumbles" in d:
        f = d["e6_en_fumbles"]
        diag_sev["Word Clarity & Articulation"].append(0.20 if f <= 1 else (0.60 if f <= 3 else 0.90))
    # D2: Kharaj semitone delta above comfortable floor
    if "d2_pitch_delta_semitones" in d:
        delta = d["d2_pitch_delta_semitones"]
        diag_sev["Pitch Control / Lowering Pitch"].append(0.20 if delta <= 2 else (0.60 if delta <= 4 else 0.95))
    # D3: Aakar sustain seconds
    if "d3_aakar_sec" in d:
        sec = d["d3_aakar_sec"]
        diag_sev["Breath Support & Long Sentences"].append(0.95 if sec < 12 else (0.55 if sec < 20 else 0.15))
    # E1: MPT seconds
    if "e1_mpt_sec" in d:
        sec = d["e1_mpt_sec"]
        diag_sev["Breath Support & Long Sentences"].append(0.90 if sec < 15 else (0.50 if sec < 22 else 0.15))
    # D4: Kaku & Balaghat score out of 10
    if "d4_prosody_score_10" in d:
        sc = d["d4_prosody_score_10"]
        diag_sev["Sentence Emphasis & Prosody"].append(0.95 if sc <= 4 else (0.60 if sc <= 7 else 0.15))
    # D5: Resonance 3-point check
    if "d5_resonance_passes_3" in d:
        p = d["d5_resonance_passes_3"]
        diag_sev["Deep Bass & Resonance"].append(0.95 if p <= 1 else (0.55 if p == 2 else 0.15))
    # E2: s/z ratio
    if "e2_sz_ratio" in d:
        r = d["e2_sz_ratio"]
        if r >= 1.4:
            diag_sev["Vocal Stamina (30-60 min)"].append(0.90)
            diag_sev["Vocal Cooldown & Recovery"].append(0.85)
    # E4: Vocal Fatigue Index Factor 1
    if "e4_vfi_f1" in d:
        vfi = d["e4_vfi_f1"]
        sev = 0.95 if vfi >= 24 else (0.55 if vfi >= 15 else 0.20)
        diag_sev["Vocal Stamina (30-60 min)"].append(sev)
        diag_sev["Vocal Cooldown & Recovery"].append(min(1.0, sev))
        diag_sev["Tension Release & Warm-up"].append(min(1.0, sev * 0.85))

    prof_w = PROFESSION_WEIGHTS.get(user.profession, PROFESSION_WEIGHTS["Stage Actor"])
    final_sev: Dict[str, float] = {}
    for b in ALL_BOTTLENECKS:
        d_score = sum(diag_sev[b]) / len(diag_sev[b]) if diag_sev[b] else 0.40
        goal_score = 1.0 if b in user.selected_bottlenecks[:2] else (0.6 if b in user.selected_bottlenecks else 0.2)
        p_score = prof_w.get(b, 0.5)
        final_sev[b] = round(0.55 * d_score + 0.30 * goal_score + 0.15 * p_score, 3)
    return final_sev


def get_curriculum_stage(user: UserProfile, severities: Dict[str, float]) -> Tuple[str, int, Dict[str, Any]]:
    """Determine 90-day week/phase or Expert Maintenance Mode."""
    # Check if user graduated (completed >=72 sessions OR cleared all bottlenecks after >=36 sessions)
    if user.completed_sessions >= 72 or (user.completed_sessions >= 36 and max(severities.values()) <= 0.30):
        day_idx = user.completed_sessions % 6
        return "expert_maintenance", (user.completed_sessions // 6) + 1, {
            **WEEKLY_PROGRESSIONS["expert_maintenance"],
            "expert_rotation_theme": EXPERT_6DAY_ROTATION[day_idx][0],
            "expert_focus_bottlenecks": EXPERT_6DAY_ROTATION[day_idx][1],
        }
    week = (user.completed_sessions // 6) + 1
    if week <= 4:
        return "foundation_w1_w4", week, WEEKLY_PROGRESSIONS["foundation_w1_w4"]
    elif week <= 8:
        return "expansion_w5_w8", week, WEEKLY_PROGRESSIONS["expansion_w5_w8"]
    else:
        return "mastery_w9_w13", min(week, 13), WEEKLY_PROGRESSIONS["mastery_w9_w13"]


def apply_safety_filter(
    exercises: List[Dict[str, Any]],
    safety_rules: List[Dict[str, Any]],
    user_flags: List[str],
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """Remove contraindicated exercises and log active safety swaps."""
    blocked_ids = set()
    swap_notes = []
    flag_set = set(user_flags)
    for rule in safety_rules:
        if rule["flag"] in flag_set:
            blocked_ids.update(rule["block_ids"])
            swap_notes.append(f"Safety rule '{rule['flag']}': blocked {rule['block_ids']} -> auto-swapped to {rule['swap_to']}")
    safe_pool = [ex for ex in exercises if ex["id"] not in blocked_ids]
    return safe_pool, swap_notes


def score_exercise(
    ex: Dict[str, Any],
    user: UserProfile,
    severities: Dict[str, float],
    stage_name: str,
    stage_cfg: Dict[str, Any],
) -> float:
    """Compute 0-100 relevance score for an exercise given user state and curriculum stage."""
    # 1. Primary & secondary bottleneck severity
    score = 45.0 * severities.get(ex["primary_bottleneck"], 0.3)
    sec_scores = [severities.get(b, 0.0) for b in ex.get("secondary_bottlenecks", [])]
    if sec_scores:
        score += 15.0 * max(sec_scores)

    # 2. Language priority fit (Hindi P0 vs English P1)
    lang = ex["language_priority"]
    if lang == user.primary_language or lang == "Both (P0/P1)":
        score += 20.0
    else:
        score += 6.0  # secondary language still available as crossover

    # 3. Profession fit
    profs = ex.get("target_professions", [])
    if user.profession in profs or "All Performers" in profs:
        score += 10.0

    # 4. Curriculum difficulty progression fit
    if ex["difficulty"] in stage_cfg["allowed_difficulties"]:
        score += 10.0
        # Slight boost for newly unlocked difficulty tier in Weeks 5-13
        if stage_name == "expansion_w5_w8" and ex["difficulty"] == "Intermediate":
            score += 5.0
        elif stage_name in ("mastery_w9_w13", "expert_maintenance") and ex["difficulty"] == "Advanced":
            score += 6.0
    else:
        score -= 25.0  # suppress advanced drills in foundation weeks

    # 5. Expert Maintenance 6-day rotation boost
    if stage_name == "expert_maintenance":
        if ex["primary_bottleneck"] in stage_cfg.get("expert_focus_bottlenecks", []):
            score += 12.0

    # 6. Anchor stability vs. weekly novelty rotation
    anchors = FUNDAMENTAL_ANCHORS.get(ex["routine_phase"], [])
    if ex["id"] in anchors:
        score += 6.0  # keep fundamentals stable
    elif ex["id"] not in user.recent_exercise_ids:
        score += 8.0  # rotate non-anchor drills week-over-week
    else:
        score -= 6.0

    return round(score, 2)


def attach_passage(
    ex_id: str,
    user: UserProfile,
    passages: List[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Attach a matched formatted Hindi P0 / English P1 practice passage if applicable."""
    matches = [p for p in passages if ex_id in p.get("target_exercise_ids", [])]
    if not matches:
        return None
    # Prefer user's primary language, rotate by completed_sessions
    lang_matches = [p for p in matches if p["language"] == user.primary_language]
    pool = lang_matches if lang_matches else matches
    return pool[user.completed_sessions % len(pool)]


def build_daily_routine(
    user: UserProfile,
    bank_path: Path,
    passages_path: Path,
) -> Dict[str, Any]:
    """Build a complete, sequenced, time-exact daily routine for any budget in 5..60 min."""
    if user.daily_budget_min not in VALID_BUDGETS:
        raise ValueError(f"daily_budget_min must be one of {VALID_BUDGETS}, got {user.daily_budget_min}")

    bank = json.loads(bank_path.read_text(encoding="utf-8"))
    passages = json.loads(passages_path.read_text(encoding="utf-8"))["passages"]

    severities = compute_bottleneck_severities(user)
    stage_name, week_num, stage_cfg = get_curriculum_stage(user, severities)
    safe_pool, safety_notes = apply_safety_filter(
        bank["exercises"], bank["safety_screener_rules"], user.safety_flags
    )

    total_sec = user.daily_budget_min * 60
    phase_shares = PHASE_BUDGET_SHARES[user.daily_budget_min]

    selected_blocks = []
    used_ids = set()
    allocated_sec = 0

    for phase in PHASE_ORDER:
        share = phase_shares.get(phase, 0.0)
        if share <= 0:
            continue
        phase_budget_sec = int(round(total_sec * share))
        candidates = [ex for ex in safe_pool if ex["routine_phase"] == phase and ex["id"] not in used_ids]
        ranked = sorted(
            candidates,
            key=lambda e: score_exercise(e, user, severities, stage_name, stage_cfg),
            reverse=True,
        )

        phase_used_sec = 0
        for ex in ranked:
            min_s = ex["min_duration_sec"]
            rec_s = ex["recommended_duration_min"] * 60
            remaining = phase_budget_sec - phase_used_sec
            if remaining < 45:
                break
            # Assign duration cleanly within [min_s, rec_s] or fit remaining budget for 5-min express
            if remaining >= rec_s:
                dur = rec_s
            elif remaining >= min_s:
                dur = (remaining // 15) * 15
            elif phase_used_sec == 0:
                dur = max(45, (remaining // 15) * 15)
            else:
                break

            passage = attach_passage(ex["id"], user, passages)
            selected_blocks.append({
                "phase": phase,
                "id": ex["id"],
                "name": ex["name"],
                "hindi_name": ex["hindi_name"],
                "language_priority": ex["language_priority"],
                "primary_bottleneck": ex["primary_bottleneck"],
                "difficulty": ex["difficulty"],
                "assigned_duration_sec": dur,
                "relevance_score": score_exercise(ex, user, severities, stage_name, stage_cfg),
                "drill_text_or_ratios": ex["exact_drill_text_or_ratios"],
                "attached_passage_id": passage["passage_id"] if passage else None,
            })
            used_ids.add(ex["id"])
            phase_used_sec += dur
            allocated_sec += dur

    # Absorb any rounding remainder (+/- seconds) into the highest-scoring applied/breath block
    delta_sec = total_sec - allocated_sec
    if selected_blocks and delta_sec != 0:
        best_idx = max(range(len(selected_blocks)), key=lambda i: selected_blocks[i]["relevance_score"])
        selected_blocks[best_idx]["assigned_duration_sec"] += delta_sec
        allocated_sec += delta_sec

    checkpoint_due = (user.completed_sessions in (0, 24, 48, 72))

    return {
        "mode": "Expert Maintenance Mode" if stage_name == "expert_maintenance" else "90-Day Progressive Course",
        "curriculum_stage": stage_name,
        "week_number": week_num,
        "session_number": user.completed_sessions + 1,
        "re_diagnostic_checkpoint_due": checkpoint_due,
        "weekly_progression_targets": {
            "nadi_shodhana_ratio": stage_cfg["nadi_shodhana_ratio"],
            "aakar_target_sec": stage_cfg["aakar_target_sec"],
            "twister_tempo": stage_cfg["twister_tempo"],
            "projection_distance": stage_cfg["projection_distance"],
            "expert_rotation_theme": stage_cfg.get("expert_rotation_theme"),
        },
        "target_budget_min": user.daily_budget_min,
        "actual_total_min": round(allocated_sec / 60.0, 2),
        "safety_swaps_applied": safety_notes,
        "top_3_bottlenecks": sorted(severities.items(), key=lambda kv: kv[1], reverse=True)[:3],
        "exercise_count": len(selected_blocks),
        "routine": selected_blocks,
    }


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    bank_p = base / "voice_speech_exercise_bank.json"
    pass_p = base / "practice_passages_bank.json"

    # Validate all 9 budget tiers + progression + safety + Expert Maintenance
    test_cases = [
        ("Hindi Stage Actor (W1, 10m, Pitch+Clarity)", UserProfile(
            profession="Stage Actor", primary_language="Hindi (P0)", daily_budget_min=10,
            completed_sessions=2, selected_bottlenecks=["Deep Bass & Resonance", "Word Clarity & Articulation"],
            diagnostics={"d1_fumbles": 6, "d2_pitch_delta_semitones": 5.5, "d3_aakar_sec": 11, "d4_prosody_score_10": 5}
        )),
        ("Hindi Stage Actor (W6 Expansion, 25m)", UserProfile(
            profession="Stage Actor", primary_language="Hindi (P0)", daily_budget_min=25,
            completed_sessions=33, selected_bottlenecks=["Deep Bass & Resonance", "Sentence Emphasis & Prosody"],
            diagnostics={"d1_fumbles": 3, "d2_pitch_delta_semitones": 3.5, "d3_aakar_sec": 17, "d4_prosody_score_10": 6}
        )),
        ("Conference Speaker w/ Hypertension + TMJ (W10, 40m)", UserProfile(
            profession="Conference Speaker", primary_language="English (P1)", daily_budget_min=40,
            completed_sessions=58, selected_bottlenecks=["Vocal Stamina (30-60 min)", "Breath Support & Long Sentences"],
            safety_flags=["hypertension_or_heart_condition", "tmj_jaw_clicking"],
            diagnostics={"e1_mpt_sec": 14, "e4_vfi_f1": 26, "e6_en_fumbles": 4}
        )),
        ("Post-90-Day Expert Maintenance (5m Express)", UserProfile(
            profession="Stage Actor", primary_language="Hindi (P0)", daily_budget_min=5,
            completed_sessions=80, diagnostics={"d1_fumbles": 0, "d2_pitch_delta_semitones": 1.0, "d3_aakar_sec": 26}
        )),
        ("Post-90-Day Expert Maintenance (60m Full Studio)", UserProfile(
            profession="Stage Actor", primary_language="Hindi (P0)", daily_budget_min=60,
            completed_sessions=84, diagnostics={"d1_fumbles": 1, "d2_pitch_delta_semitones": 1.0, "d3_aakar_sec": 28}
        )),
    ]

    for label, prof in test_cases:
        out = build_daily_routine(prof, bank_p, pass_p)
        assert out["actual_total_min"] == prof.daily_budget_min, f"Budget mismatch in {label}"
        # Verify strict phase monotonicity
        phase_idxs = [PHASE_ORDER.index(b["phase"]) for b in out["routine"]]
        assert phase_idxs == sorted(phase_idxs), f"Phase order violated in {label}"
        # Verify safety constraints
        if "hypertension_or_heart_condition" in prof.safety_flags:
            ids = {b["id"] for b in out["routine"]}
            assert not (ids & {"PRN-02", "PRN-04", "PRN-05", "PRN-06"}), "Hypertension safety breach!"
        if "tmj_jaw_clicking" in prof.safety_flags:
            ids = {b["id"] for b in out["routine"]}
            assert not (ids & {"ART-08", "PRN-08"}), "TMJ safety breach!"
        passages_attached = sum(1 for b in out["routine"] if b["attached_passage_id"])
        print(f"[PASS] {label} -> {out['mode']} (Wk {out['week_number']}) | {out['exercise_count']} drills | {out['actual_total_min']} min | {passages_attached} passages attached")

    # Quick sweep across all 9 budgets
    for b in VALID_BUDGETS:
        out = build_daily_routine(UserProfile(daily_budget_min=b, completed_sessions=30), bank_p, pass_p)
        assert out["actual_total_min"] == b
    print(f"[PASS] All 9 time budgets verified exact: {VALID_BUDGETS}")
