"""
G2P (Grapheme-to-Phoneme) + IPA alignment + Pronunciation Scoring.

Uses:
  - eSpeak-ng (when installed) for English + Hindi IPA conversion
  - Built-in rule-based Devanagari & English IPA fallback (preserves Hindi Nuqta,
    Mahaprana aspiration, retroflexes, and श-ष-स sibilants)
  - panphon (when installed) for articulatory feature edit distance, with a pure-Python
    articulatory feature fallback
  - Needleman-Wunsch alignment mapping recognized phone stream (with timestamps)
    back onto each reference word.
"""

from __future__ import annotations

import re
import shutil
import subprocess
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

try:
    import panphon.distance  # type: ignore

    _PANPHON_DIST = panphon.distance.Distance()
except Exception:
    _PANPHON_DIST = None


# ---------------------------------------------------------------------------
# Minimal articulatory feature table for pure-Python phonetic similarity
# (used when panphon is unavailable; also powers Hindi/English diagnostic tips)
# ---------------------------------------------------------------------------
PHONE_CLASSES: Dict[str, Tuple[str, str, str]] = {
    # (manner, place, voice_asp)
    "p": ("stop", "bilabial", "vl"),
    "pʰ": ("stop", "bilabial", "vl_asp"),
    "b": ("stop", "bilabial", "vd"),
    "bʱ": ("stop", "bilabial", "vd_asp"),
    "f": ("fricative", "labiodental", "vl"),
    "v": ("fricative", "labiodental", "vd"),
    "ʋ": ("approx", "labiodental", "vd"),
    "t̪": ("stop", "dental", "vl"),
    "t̪ʰ": ("stop", "dental", "vl_asp"),
    "d̪": ("stop", "dental", "vd"),
    "d̪ʱ": ("stop", "dental", "vd_asp"),
    "t": ("stop", "alveolar", "vl"),
    "tʰ": ("stop", "alveolar", "vl_asp"),
    "d": ("stop", "alveolar", "vd"),
    "ʈ": ("stop", "retroflex", "vl"),
    "ʈʰ": ("stop", "retroflex", "vl_asp"),
    "ɖ": ("stop", "retroflex", "vd"),
    "ɖʱ": ("stop", "retroflex", "vd_asp"),
    "ɽ": ("flap", "retroflex", "vd"),
    "ɽʱ": ("flap", "retroflex", "vd_asp"),
    "k": ("stop", "velar", "vl"),
    "kʰ": ("stop", "velar", "vl_asp"),
    "ɡ": ("stop", "velar", "vd"),
    "g": ("stop", "velar", "vd"),
    "ɡʱ": ("stop", "velar", "vd_asp"),
    "q": ("stop", "uvular", "vl"),
    "x": ("fricative", "velar", "vl"),
    "ɣ": ("fricative", "velar", "vd"),
    "s": ("fricative", "alveolar", "vl"),
    "z": ("fricative", "alveolar", "vd"),
    "ʃ": ("fricative", "postalveolar", "vl"),
    "ʂ": ("fricative", "retroflex", "vl"),
    "ʒ": ("fricative", "postalveolar", "vd"),
    "tʃ": ("affricate", "postalveolar", "vl"),
    "tʃʰ": ("affricate", "postalveolar", "vl_asp"),
    "dʒ": ("affricate", "postalveolar", "vd"),
    "dʒʱ": ("affricate", "postalveolar", "vd_asp"),
    "θ": ("fricative", "dental", "vl"),
    "ð": ("fricative", "dental", "vd"),
    "h": ("fricative", "glottal", "vl"),
    "ɦ": ("fricative", "glottal", "vd"),
    "m": ("nasal", "bilabial", "vd"),
    "n": ("nasal", "alveolar", "vd"),
    "ɳ": ("nasal", "retroflex", "vd"),
    "ŋ": ("nasal", "velar", "vd"),
    "r": ("trill", "alveolar", "vd"),
    "ɾ": ("flap", "alveolar", "vd"),
    "l": ("lateral", "alveolar", "vd"),
    "j": ("approx", "palatal", "vd"),
    "w": ("approx", "labiovelar", "vd"),
}

VOWELS = set("aeiouəɑɔɛɪʊæʌɜː")

# Devanagari -> IPA mapping preserving Nuqta, Mahaprana, Retroflex, and श-ष-स
DEVA_CONSONANTS: Dict[str, str] = {
    "क़": "q", "ख़": "x", "ग़": "ɣ", "ज़": "z", "फ़": "f", "ड़": "ɽ", "ढ़": "ɽʱ",
    "क": "k", "ख": "kʰ", "ग": "ɡ", "घ": "ɡʱ", "ङ": "ŋ",
    "च": "tʃ", "छ": "tʃʰ", "ज": "dʒ", "झ": "dʒʱ", "ञ": "ɲ",
    "ट": "ʈ", "ठ": "ʈʰ", "ड": "ɖ", "ढ": "ɖʱ", "ण": "ɳ",
    "त": "t̪", "थ": "t̪ʰ", "द": "d̪", "ध": "d̪ʱ", "न": "n",
    "प": "p", "फ": "pʰ", "ब": "b", "भ": "bʱ", "म": "m",
    "य": "j", "र": "ɾ", "ल": "l", "व": "ʋ",
    "श": "ʃ", "ष": "ʂ", "स": "s", "ह": "ɦ",
}

DEVA_MATRAS: Dict[str, str] = {
    "ा": "aː", "ि": "ɪ", "ी": "iː", "ु": "ʊ", "ू": "uː",
    "ृ": "ɾɪ", "े": "eː", "ै": "ɛː", "ो": "oː", "ौ": "ɔː",
    "ॉ": "ɔ", "ॅ": "ɛ",
}

DEVA_INDEP_VOWELS: Dict[str, str] = {
    "अ": "ə", "आ": "aː", "इ": "ɪ", "ई": "iː", "उ": "ʊ", "ऊ": "uː",
    "ऋ": "ɾɪ", "ए": "eː", "ऐ": "ɛː", "ओ": "oː", "औ": "ɔː", "ऑ": "ɔ",
}

HALANT = "्"
NUQTA = "़"


def tokenize_ipa(ipa: str) -> List[str]:
    """Split an IPA string into phonetic tokens keeping affricates & aspiration/length markers together."""
    cleaned = re.sub(r"[ˈˌ.,!?;:\-\(\)\[\]\"'—।/|‖]", "", ipa).strip()
    tokens: List[str] = []
    i = 0
    n = len(cleaned)
    while i < n:
        ch = cleaned[i]
        if ch.isspace():
            i += 1
            continue
        # Handle affricates tʃ, dʒ
        if i + 1 < n and cleaned[i : i + 2] in ("tʃ", "dʒ"):
            tok = cleaned[i : i + 2]
            i += 2
        else:
            tok = ch
            i += 1
        # Attach combining modifiers (dental, aspiration, breathy, length, nasal)
        while i < n and cleaned[i] in ("ʰ", "ʱ", "̪", "ː", "̃", "̯", "ʲ"):
            tok += cleaned[i]
            i += 1
        tokens.append(tok)
    return tokens


def devanagari_word_to_ipa(word: str) -> List[str]:
    """Rule-based Devanagari G2P preserving Nuqta, Mahaprana, Retroflex, and श-ष-स."""
    # Expand common ligatures
    w = word.replace("क्ष", "क्‍ष").replace("त्र", "त्‍र").replace("ज्ञ", "ग्‍य").replace("\u200d", "")
    phones: List[str] = []
    i = 0
    n = len(w)
    while i < n:
        ch = w[i]
        # Check consonant + nuqta
        if i + 1 < n and w[i + 1] == NUQTA and (ch + NUQTA) in DEVA_CONSONANTS:
            cons = DEVA_CONSONANTS[ch + NUQTA]
            i += 2
        elif ch in DEVA_CONSONANTS:
            cons = DEVA_CONSONANTS[ch]
            i += 1
        elif ch in DEVA_INDEP_VOWELS:
            phones.append(DEVA_INDEP_VOWELS[ch])
            i += 1
            continue
        elif ch in ("ं", "ँ"):
            phones.append("n")
            i += 1
            continue
        elif ch == "ः":
            phones.append("h")
            i += 1
            continue
        else:
            i += 1
            continue

        phones.append(cons)
        if i < n and w[i] == HALANT:
            i += 1
        elif i < n and w[i] in DEVA_MATRAS:
            phones.append(DEVA_MATRAS[w[i]])
            i += 1
        elif i < n:
            # Inherent schwa (skip word-final schwa in modern Hindi)
            phones.append("ə")
    return phones


def english_fallback_to_ipa(word: str) -> List[str]:
    """Simple digraph-aware English IPA approximation when eSpeak-ng is not installed."""
    w = re.sub(r"[^a-z]", "", word.lower())
    digraphs = [
        ("tion", ["ʃ", "ə", "n"]), ("ch", ["tʃ"]), ("sh", ["ʃ"]), ("th", ["θ"]),
        ("ph", ["f"]), ("ng", ["ŋ"]), ("ck", ["k"]), ("ee", ["iː"]), ("oo", ["uː"]),
    ]
    singles = {
        "a": "æ", "b": "b", "c": "k", "d": "d", "e": "ɛ", "f": "f", "g": "ɡ",
        "h": "h", "i": "ɪ", "j": "dʒ", "k": "k", "l": "l", "m": "m", "n": "n",
        "o": "ɔ", "p": "p", "q": "k", "r": "r", "s": "s", "t": "t", "u": "ʌ",
        "v": "v", "w": "w", "x": "ks", "y": "j", "z": "z",
    }
    out: List[str] = []
    i = 0
    while i < len(w):
        matched = False
        for dg, ph in digraphs:
            if w.startswith(dg, i):
                out.extend(ph)
                i += len(dg)
                matched = True
                break
        if not matched:
            p = singles.get(w[i])
            if p:
                out.extend(tokenize_ipa(p))
            i += 1
    return out


def espeak_word_to_ipa(word: str, language: str) -> Optional[List[str]]:
    """Run eSpeak-ng if available on PATH."""
    exe = shutil.which("espeak-ng") or shutil.which("espeak")
    if not exe:
        return None
    voice = "hi" if language == "hindi" else "en-us"
    try:
        res = subprocess.run(
            [exe, "-v", voice, "--ipa=3", "-q", word],
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        if res.returncode == 0 and res.stdout.strip():
            # eSpeak-ng --ipa=3 separates phones with underscores
            raw = res.stdout.strip().replace("_", " ")
            toks = tokenize_ipa(raw)
            if toks:
                return toks
    except Exception:
        return None
    return None


def word_to_ipa(word: str, language: str) -> Tuple[List[str], str]:
    """Return (ipa_tokens, source_name) for a single word."""
    has_deva = bool(re.search(r"[\u0900-\u097F]", word))
    if has_deva:
        # Preserve explicit Nuqta/Mahaprana/श-ष-स rules when Devanagari contains special contrasts,
        # otherwise prefer eSpeak-ng if installed.
        if any(ch in word for ch in (NUQTA, "ष", "श", "ड़", "ढ़")):
            return devanagari_word_to_ipa(word), "deva-rules"
        ep = espeak_word_to_ipa(word, "hindi")
        if ep:
            return ep, "espeak-ng"
        return devanagari_word_to_ipa(word), "deva-rules"

    ep = espeak_word_to_ipa(word, "english" if language == "english" else "hindi")
    if ep:
        return ep, "espeak-ng"
    return english_fallback_to_ipa(word), "en-fallback"


def phone_distance(a: str, b: str) -> float:
    """Normalized phonetic distance in [0.0, 1.0]. 0 = identical, 1 = completely different."""
    if a == b:
        return 0.0
    # Strip length mark for mild vowel-length tolerance
    a_base, b_base = a.replace("ː", ""), b.replace("ː", "")
    if a_base == b_base:
        return 0.12

    if _PANPHON_DIST is not None:
        try:
            d = _PANPHON_DIST.weighted_feature_edit_distance(a, b)
            # panphon distances are typically 0..6 for single phones
            return min(1.0, float(d) / 5.0)
        except Exception:
            pass

    a_v = any(c in VOWELS for c in a_base)
    b_v = any(c in VOWELS for c in b_base)
    if a_v and b_v:
        return 0.35
    if a_v != b_v:
        return 0.95

    ca = PHONE_CLASSES.get(a) or PHONE_CLASSES.get(a_base)
    cb = PHONE_CLASSES.get(b) or PHONE_CLASSES.get(b_base)
    if ca and cb:
        diff = sum(1 for x, y in zip(ca, cb) if x != y)
        return [0.0, 0.65, 0.85, 0.95][diff]
    return 0.85


@dataclass
class TimedPhone:
    phone: str
    start_sec: float
    end_sec: float


def align_phones(expected: List[str], heard: List[TimedPhone]) -> List[Tuple[Optional[str], Optional[TimedPhone], float]]:
    """Needleman-Wunsch alignment between expected IPA tokens and recognized TimedPhones."""
    n, m = len(expected), len(heard)
    gap = 0.72
    dp = [[0.0] * (m + 1) for _ in range(n + 1)]
    bt = [[0] * (m + 1) for _ in range(n + 1)]  # 1=diag, 2=up (del), 3=left (ins)

    for i in range(1, n + 1):
        dp[i][0] = i * gap
        bt[i][0] = 2
    for j in range(1, m + 1):
        dp[0][j] = j * gap
        bt[0][j] = 3

    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost_sub = dp[i - 1][j - 1] + phone_distance(expected[i - 1], heard[j - 1].phone)
            cost_del = dp[i - 1][j] + gap
            cost_ins = dp[i][j - 1] + gap
            if cost_sub <= cost_del and cost_sub <= cost_ins:
                dp[i][j] = cost_sub
                bt[i][j] = 1
            elif cost_del <= cost_ins:
                dp[i][j] = cost_del
                bt[i][j] = 2
            else:
                dp[i][j] = cost_ins
                bt[i][j] = 3

    aligned: List[Tuple[Optional[str], Optional[TimedPhone], float]] = []
    i, j = n, m
    while i > 0 or j > 0:
        move = bt[i][j]
        if move == 1:
            d = phone_distance(expected[i - 1], heard[j - 1].phone)
            aligned.append((expected[i - 1], heard[j - 1], d))
            i -= 1
            j -= 1
        elif move == 2:
            aligned.append((expected[i - 1], None, 1.0))
            i -= 1
        else:
            aligned.append((None, heard[j - 1], 0.5))
            j -= 1
    aligned.reverse()
    return aligned


def diagnose_tip(expected: List[str], heard: List[str], score: float) -> Optional[str]:
    """Generate a specific, actionable Hindi/English pronunciation tip when score < 78."""
    if score >= 78:
        return None
    exp_set, hrd_set = set(expected), set(heard)

    if ("ʃ" in exp_set or "ʂ" in exp_set) and "s" in hrd_set and not ({"ʃ", "ʂ"} & hrd_set):
        return "Sibilant swap (श/ष → स): raise the tongue blade slightly back for a crisp 'sh'."
    if "f" in exp_set and ("pʰ" in hrd_set or "p" in hrd_set) and "f" not in hrd_set:
        return "Nuqta फ़ → फ: touch upper teeth lightly to lower lip for /f/ instead of closing both lips."
    if "z" in exp_set and ("dʒ" in hrd_set or "s" in hrd_set) and "z" not in hrd_set:
        return "Nuqta ज़ → ज/स: keep a steady voiced buzz at the alveolar ridge for /z/."
    if "q" in exp_set and "k" in hrd_set and "q" not in hrd_set:
        return "Nuqta क़ → क: articulate slightly deeper at the back of the soft palate."
    if any(p.endswith("ʰ") or p.endswith("ʱ") for p in exp_set) and not any(
        p.endswith("ʰ") or p.endswith("ʱ") for p in hrd_set
    ):
        return "Weak Mahaprana aspiration: release a clear puff of breath on the aspirated consonant."
    if any(p in ("ʈ", "ʈʰ", "ɖ", "ɖʱ", "ɽ") for p in exp_set) and any(
        p in ("t̪", "t", "d̪", "d") for p in hrd_set
    ):
        return "Retroflex vs. dental swap (ट/ड vs त/द): curl the tongue tip slightly back to the hard palate."
    if not heard:
        return "Word sounded skipped or heavily swallowed — slow down and release each syllable."
    if len(heard) < len(expected) * 0.6:
        return "Ending consonants or syllables were dropped — articulate clearly through the last sound."
    return "Articulation sounded slightly blurred — practise slowly at 60% speed before speeding up."


def clean_reference_words(text: str) -> List[str]:
    """Strip passage markdown cues (**bold**, *italic*, /, //) and return speakable words."""
    # Unwrap **bold** operative words BEFORE removing *italic* stage cues
    no_bold = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    no_cues = re.sub(r"\*[^*]+\*", " ", no_bold)
    no_pauses = no_cues.replace("//", " ").replace("/", " ").replace("।", " ").replace("॥", " ")
    raw_words = re.findall(r"[A-Za-z0-9'\u0900-\u0963\u0966-\u097F]+", no_pauses)
    return [w for w in raw_words if w.strip("'")]


def score_words(
    reference_text: str,
    heard_phones: List[TimedPhone],
    language: str,
    total_duration_sec: float,
) -> Dict[str, object]:
    """Align reference words against heard TimedPhones and compute word-level scores."""
    words = clean_reference_words(reference_text)
    if not words:
        return {"overall_score": 0, "words": [], "g2p_engine": "none"}

    word_ipas: List[Tuple[str, List[str]]] = []
    engines = set()
    flat_expected: List[str] = []
    phone_to_word: List[int] = []

    for idx, w in enumerate(words):
        ipa, eng = word_to_ipa(w, language)
        engines.add(eng)
        if not ipa:
            ipa = ["ə"]
        word_ipas.append((w, ipa))
        for p in ipa:
            flat_expected.append(p)
            phone_to_word.append(idx)

    aligned = align_phones(flat_expected, heard_phones)

    # Bucket aligned results back to each word index
    word_dists: List[List[float]] = [[] for _ in words]
    word_heard: List[List[TimedPhone]] = [[] for _ in words]
    exp_cursor = 0
    last_word = 0
    for exp_p, hrd_p, dist in aligned:
        if exp_p is not None:
            w_idx = phone_to_word[exp_cursor]
            last_word = w_idx
            exp_cursor += 1
            word_dists[w_idx].append(dist)
            if hrd_p is not None:
                word_heard[w_idx].append(hrd_p)
        elif hrd_p is not None:
            # Extra inserted phone: attach softly to current word
            word_heard[last_word].append(hrd_p)
            word_dists[last_word].append(0.35)

    results = []
    prev_end = 0.0
    avg_word_dur = total_duration_sec / max(1, len(words))

    for idx, (w, exp_ipa) in enumerate(word_ipas):
        dists = word_dists[idx]
        mean_d = sum(dists) / len(dists) if dists else 1.0
        worst_d = max(dists) if dists else 1.0
        # Blend mean distance with worst phoneme error so a clear single-consonant swap (श->स) stands out
        blended = 0.65 * mean_d + 0.35 * worst_d
        score = round(max(0.0, min(100.0, (1.0 - blended) * 100.0)))
        hrd_list = word_heard[idx]
        if hrd_list:
            start_s = round(hrd_list[0].start_sec, 2)
            end_s = round(max(start_s + 0.15, hrd_list[-1].end_sec), 2)
        else:
            start_s = round(prev_end, 2)
            end_s = round(min(total_duration_sec, prev_end + avg_word_dur), 2)
        prev_end = end_s

        status = "good" if score >= 78 else ("borderline" if score >= 58 else "mispronounced")
        heard_str = [h.phone for h in hrd_list]
        results.append(
            {
                "word": w,
                "start_sec": start_s,
                "end_sec": end_s,
                "score": score,
                "status": status,
                "expected_ipa": "".join(exp_ipa),
                "heard_ipa": "".join(heard_str),
                "tip": diagnose_tip(exp_ipa, heard_str, score),
            }
        )

    overall = round(sum(r["score"] for r in results) / len(results))
    return {
        "overall_score": overall,
        "words": results,
        "flagged_count": sum(1 for r in results if r["status"] == "mispronounced"),
        "g2p_engine": "+".join(sorted(engines)),
    }
