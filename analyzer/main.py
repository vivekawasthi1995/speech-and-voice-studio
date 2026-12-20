"""
Speech & Voice Studio — Self-Hosted Free-Tier Pronunciation & Voice Analyzer (FastAPI)
--------------------------------------------------------------------------------------
Combines:
  1. Allosaurus (open-source universal IPA phone recognizer) + eSpeak-ng + panphon
     -> word-by-word pronunciation scores, timestamps (tap to replay), and Hindi/English tips
  2. Praat (praat-parselmouth) -> pitch floor (Kharaj), sustain, pauses, end-of-phrase drop

Free-tier hosting targets (₹0 upfront):
  - Hugging Face Spaces (Docker SDK, CPU Basic: 2 vCPU, 16 GB RAM, port 7860)
  - Modal (Serverless Python containers, $30/mo free credit, scales to zero)
  - Local Docker / Python (`uvicorn main:app --port 7860`)
"""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from acoustics import analyze_acoustics
from pronunciation import TimedPhone, clean_reference_words, score_words

MAX_BYTES = 15 * 1024 * 1024  # 15 MB (~2.5 min webm/wav)
MAX_DURATION_SEC = 155.0

app = FastAPI(title="Speech & Voice Studio — Pronunciation Analyzer", version="1.0.0")

allow_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

_RECOGNIZER = None
_RECOGNIZER_ERR: Optional[str] = None


def get_recognizer():
    """Lazy-load Allosaurus universal phone recognizer so health checks are instant."""
    global _RECOGNIZER, _RECOGNIZER_ERR
    if _RECOGNIZER is not None:
        return _RECOGNIZER
    try:
        from allosaurus.app import read_recognizer  # type: ignore

        _RECOGNIZER = read_recognizer()
        return _RECOGNIZER
    except Exception as exc:
        _RECOGNIZER_ERR = str(exc)
        return None


def convert_to_16k_wav(src_path: str, dst_path: str) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        # If already wav, copy directly
        if src_path.lower().endswith(".wav"):
            shutil.copyfile(src_path, dst_path)
            return
        raise RuntimeError("ffmpeg is required to decode non-WAV audio.")
    res = subprocess.run(
        [ffmpeg, "-y", "-i", src_path, "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", dst_path],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Audio conversion failed: {res.stderr[-200:]}")


def recognize_phones(wav_path: str, language: str) -> tuple[List[TimedPhone], str]:
    rec = get_recognizer()
    if rec is None:
        raise RuntimeError(
            f"Allosaurus recognizer is not installed in this environment ({_RECOGNIZER_ERR or 'missing package'})."
        )
    lang_id = "hin" if language == "hindi" else ("eng" if language == "english" else "ipa")
    raw = rec.recognize(wav_path, lang_id=lang_id, timestamp=True)
    phones: List[TimedPhone] = []
    for line in str(raw).splitlines():
        parts = line.strip().split()
        if len(parts) >= 3:
            try:
                start = float(parts[0])
                dur = float(parts[1])
                ph = parts[2]
                phones.append(TimedPhone(phone=ph, start_sec=start, end_sec=start + dur))
            except ValueError:
                continue
    return phones, f"allosaurus({lang_id})"


@app.get("/health")
def health():
    return {
        "ok": True,
        "ffmpeg": bool(shutil.which("ffmpeg")),
        "espeak_ng": bool(shutil.which("espeak-ng") or shutil.which("espeak")),
        "allosaurus_loaded": _RECOGNIZER is not None,
    }


@app.post("/analyze")
async def analyze(
    audio: UploadFile = File(...),
    text: str = Form(...),
    language: str = Form("hindi"),
):
    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Reference text is required.")

    raw_bytes = await audio.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Audio file is empty.")
    if len(raw_bytes) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Audio clip too large (max 15 MB / ~2 minutes).")

    lang = language.lower().strip()
    if lang not in ("hindi", "english", "both"):
        lang = "hindi"

    suffix = Path(audio.filename or "clip.webm").suffix or ".webm"
    with tempfile.TemporaryDirectory(prefix="vss_analyze_") as tmp:
        src = os.path.join(tmp, f"in{suffix}")
        wav = os.path.join(tmp, "out16k.wav")
        with open(src, "wb") as f:
            f.write(raw_bytes)

        try:
            convert_to_16k_wav(src, wav)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc))

        words = clean_reference_words(text)
        acoustics = analyze_acoustics(wav, word_count=len(words))
        duration = float(acoustics["duration_sec"] or 0.0)
        if duration > MAX_DURATION_SEC:
            raise HTTPException(status_code=413, detail="Audio clip exceeds 2.5 minute limit.")

        try:
            heard_phones, rec_engine = recognize_phones(wav, lang)
        except Exception as exc:
            raise HTTPException(status_code=503, detail=str(exc))

        pron = score_words(text, heard_phones, lang, duration)

    return {
        "language": lang,
        "overall_score": pron["overall_score"],
        "flagged_count": pron["flagged_count"],
        "words": pron["words"],
        "acoustics": acoustics,
        "engine": f"{rec_engine}+{pron['g2p_engine']}+{acoustics['acoustics_engine']}",
    }
