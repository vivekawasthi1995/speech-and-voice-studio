"""
Acoustic voice metrics via Praat (praat-parselmouth) with a pure-Python stdlib WAV fallback.
Computes:
  - duration_sec
  - pitch_median_hz & kharaj_floor_hz (10th percentile voiced F0) & semitone_delta
  - pitch_stability_st (std-dev in semitones)
  - longest_sustain_sec (longest continuous voiced segment — Aakar / MPT indicator)
  - pause_count (silent gaps >= 250ms)
  - end_volume_drop_db (last 20% voiced loudness minus middle 60% — detects trailing off)
  - estimated_wpm
"""

from __future__ import annotations

import math
import statistics
import wave
import struct
from typing import Dict, List, Optional

try:
    import parselmouth  # type: ignore

    HAS_PARSELMOUTH = True
except Exception:
    HAS_PARSELMOUTH = False


def _hz_to_semitones(hz: float, ref: float = 100.0) -> float:
    return 12.0 * math.log2(max(hz, 1e-3) / ref)


def _read_wav_mono(path: str) -> tuple[List[float], int]:
    with wave.open(path, "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        n = wf.getnframes()
        raw = wf.readframes(n)
    if sw != 2:
        raise ValueError("Expected 16-bit PCM WAV")
    total = len(raw) // 2
    ints = struct.unpack(f"<{total}h", raw)
    if ch == 1:
        samples = [v / 32768.0 for v in ints]
    else:
        samples = [sum(ints[i : i + ch]) / (ch * 32768.0) for i in range(0, total, ch)]
    return samples, sr


def _estimate_frame_f0(frame: List[float], sr: int, fmin: float = 65.0, fmax: float = 420.0) -> Optional[float]:
    n = len(frame)
    energy = sum(x * x for x in frame) / n
    if energy < 1e-4:
        return None
    min_lag = max(1, int(sr / fmax))
    max_lag = min(n - 2, int(sr / fmin))
    corrs: List[tuple[int, float]] = []
    for lag in range(min_lag, max_lag):
        num = 0.0
        den1 = 0.0
        den2 = 0.0
        for i in range(n - lag):
            a = frame[i]
            b = frame[i + lag]
            num += a * b
            den1 += a * a
            den2 += b * b
        denom = math.sqrt(den1 * den2) + 1e-9
        corrs.append((lag, num / denom))

    if len(corrs) < 3:
        return None
    # Pick the FIRST strong local peak (prevents octave-halving at 2*period)
    best_overall = max(c for _, c in corrs)
    if best_overall < 0.55:
        return None
    peak_thresh = max(0.55, best_overall * 0.90)
    for k in range(1, len(corrs) - 1):
        lag, val = corrs[k]
        if val >= peak_thresh and val >= corrs[k - 1][1] and val >= corrs[k + 1][1]:
            return sr / lag
    best_lag = max(corrs, key=lambda kv: kv[1])[0]
    return sr / best_lag


def analyze_acoustics(wav_path: str, word_count: int = 0) -> Dict[str, object]:
    """Extract acoustic voice metrics from a 16kHz mono 16-bit WAV file."""
    samples, sr = _read_wav_mono(wav_path)
    duration = len(samples) / max(1, sr)

    frame_sec = 0.03
    hop_sec = 0.02
    frame_len = max(160, int(sr * frame_sec))
    hop_len = max(80, int(sr * hop_sec))

    rms_vals: List[float] = []
    for start in range(0, max(1, len(samples) - frame_len + 1), hop_len):
        seg = samples[start : start + frame_len]
        rms = math.sqrt(sum(x * x for x in seg) / len(seg))
        rms_vals.append(rms)

    peak_rms = max(rms_vals) if rms_vals else 1e-6
    voiced_thresh = max(0.012, peak_rms * 0.14)
    active = [r >= voiced_thresh for r in rms_vals]

    # Longest continuous voiced sustain & pauses (>= 250 ms)
    longest_frames = 0
    cur_v = 0
    pauses = 0
    cur_s = 0
    pause_min_frames = max(1, int(0.25 / hop_sec))
    seen_voice = False
    for is_v in active:
        if is_v:
            seen_voice = True
            cur_v += 1
            if cur_v > longest_frames:
                longest_frames = cur_v
            if cur_s >= pause_min_frames:
                pauses += 1
            cur_s = 0
        else:
            cur_v = 0
            if seen_voice:
                cur_s += 1

    # End-of-phrase loudness drop (last 20% voiced frames vs middle 60%)
    voiced_rms = [r for r, is_v in zip(rms_vals, active) if is_v]
    end_drop_db = 0.0
    if len(voiced_rms) >= 10:
        n_v = len(voiced_rms)
        mid = voiced_rms[int(n_v * 0.2) : int(n_v * 0.8)]
        tail = voiced_rms[int(n_v * 0.8) :]
        mid_avg = sum(mid) / max(1, len(mid))
        tail_avg = sum(tail) / max(1, len(tail))
        end_drop_db = round(20.0 * math.log10((tail_avg + 1e-6) / (mid_avg + 1e-6)), 1)

    # Pitch via Praat (parselmouth) when installed, else pure-Python autocorrelation
    f0_vals: List[float] = []
    engine = "pure-dsp"
    if HAS_PARSELMOUTH:
        try:
            snd = parselmouth.Sound(wav_path)
            pitch = snd.to_pitch(time_step=0.02, pitch_floor=65.0, pitch_ceiling=420.0)
            f0_vals = [float(v) for v in pitch.selected_array["frequency"] if 65.0 <= v <= 420.0]
            engine = "praat-parselmouth"
        except Exception:
            f0_vals = []

    if not f0_vals:
        for idx in range(0, len(rms_vals), 2):
            if not active[idx]:
                continue
            start = idx * hop_len
            f0 = _estimate_frame_f0(samples[start : start + frame_len], sr)
            if f0:
                f0_vals.append(f0)

    pitch_median = None
    kharaj_floor = None
    semitone_delta = None
    pitch_stability_st = None
    if len(f0_vals) >= 3:
        f0_sorted = sorted(f0_vals)
        pitch_median = round(statistics.median(f0_sorted), 1)
        kharaj_floor = round(f0_sorted[max(0, int(len(f0_sorted) * 0.1))], 1)
        semitone_delta = round(_hz_to_semitones(pitch_median, kharaj_floor), 1)
        sts = [_hz_to_semitones(v, pitch_median) for v in f0_sorted]
        pitch_stability_st = round(statistics.pstdev(sts), 2)

    voiced_sec = sum(1 for x in active if x) * hop_sec
    wpm = round((word_count / duration) * 60.0) if word_count > 0 and duration > 1.0 else None

    return {
        "duration_sec": round(duration, 2),
        "voiced_sec": round(voiced_sec, 2),
        "pitch_median_hz": pitch_median,
        "kharaj_floor_hz": kharaj_floor,
        "pitch_delta_semitones": semitone_delta,
        "pitch_stability_st": pitch_stability_st,
        "longest_sustain_sec": round(longest_frames * hop_sec, 2),
        "pause_count": pauses,
        "end_volume_drop_db": end_drop_db,
        "estimated_wpm": wpm,
        "acoustics_engine": engine,
    }
