"""
Standalone CLI + unit tests for the pronunciation & acoustics analyzer.
Run unit tests:  python3 -m unittest analyzer/test_analyzer.py
Run CLI on WAV:  python3 analyzer/test_analyzer.py --wav clip.wav --text "शाम को शांत..." --lang hindi
"""

from __future__ import annotations

import math
import os
import struct
import sys
import tempfile
import unittest
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from acoustics import analyze_acoustics
from pronunciation import TimedPhone, clean_reference_words, devanagari_word_to_ipa, score_words


def _write_sine_wav(path: str, freq_hz: float = 135.0, duration_sec: float = 1.6, sr: int = 16000) -> None:
    n = int(sr * duration_sec)
    frames = bytearray()
    for i in range(n):
        t = i / sr
        # Two voiced bursts separated by a 0.35s silent pause
        if 0.65 <= t <= 1.0:
            val = 0.0
        else:
            env = 0.55 if t < 1.3 else 0.25  # simulate trailing loudness drop
            val = env * math.sin(2.0 * math.pi * freq_hz * t)
        frames.extend(struct.pack("<h", int(val * 32767)))
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(frames))


class AnalyzerTests(unittest.TestCase):
    def test_devanagari_g2p_preserves_nuqta_and_sibilants(self):
        self.assertIn("f", devanagari_word_to_ipa("फ़र्क़"))
        self.assertIn("q", devanagari_word_to_ipa("फ़र्क़"))
        self.assertIn("pʰ", devanagari_word_to_ipa("फन"))
        self.assertIn("ʃ", devanagari_word_to_ipa("शाम"))
        self.assertIn("s", devanagari_word_to_ipa("संदेश"))

    def test_clean_reference_words_strips_passage_markdown(self):
        txt = "*Chest register* हमारे पास **समय** की / कमी // नहीं है।"
        words = clean_reference_words(txt)
        self.assertEqual(words, ["हमारे", "पास", "समय", "की", "कमी", "नहीं", "है"])

    def test_score_words_flags_hindi_sibilant_and_nuqta_swaps(self):
        # Expected: "शाम फ़र्क़" -> ʃ aː m | f ə ɾ q
        # User pronounces "साम फर्क" -> s aː m | pʰ ə ɾ k
        heard = [
            TimedPhone("s", 0.0, 0.15),
            TimedPhone("aː", 0.15, 0.35),
            TimedPhone("m", 0.35, 0.50),
            TimedPhone("pʰ", 0.60, 0.72),
            TimedPhone("ə", 0.72, 0.80),
            TimedPhone("ɾ", 0.80, 0.90),
            TimedPhone("k", 0.90, 1.05),
        ]
        res = score_words("शाम फ़र्क़", heard, "hindi", 1.2)
        self.assertEqual(len(res["words"]), 2)
        w1, w2 = res["words"]
        self.assertLess(w1["score"], 85)
        self.assertEqual(w1["start_sec"], 0.0)
        self.assertLess(w2["score"], 80)
        self.assertIn("Nuqta", w2["tip"] or "")

    def test_score_words_high_score_when_clean(self):
        heard = [
            TimedPhone("ʃ", 0.0, 0.15),
            TimedPhone("aː", 0.15, 0.35),
            TimedPhone("m", 0.35, 0.50),
        ]
        res = score_words("शाम", heard, "hindi", 0.6)
        self.assertGreaterEqual(res["overall_score"], 95)
        self.assertEqual(res["flagged_count"], 0)
        self.assertIsNone(res["words"][0]["tip"])

    def test_acoustics_pure_dsp_detects_pitch_pause_and_volume_drop(self):
        with tempfile.TemporaryDirectory() as tmp:
            wav = os.path.join(tmp, "tone.wav")
            _write_sine_wav(wav, freq_hz=135.0, duration_sec=1.6)
            metrics = analyze_acoustics(wav, word_count=4)
            self.assertAlmostEqual(metrics["duration_sec"], 1.6, delta=0.05)
            self.assertIsNotNone(metrics["pitch_median_hz"])
            self.assertAlmostEqual(metrics["pitch_median_hz"], 135.0, delta=6.0)
            self.assertGreaterEqual(metrics["pause_count"], 1)
            self.assertLess(metrics["end_volume_drop_db"], -2.0)


if __name__ == "__main__":
    unittest.main()
