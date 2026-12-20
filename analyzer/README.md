# Pronunciation & Voice Analyzer (Free-Tier Self-Hosted Service)

Open-source, non-LLM FastAPI service combining:
- **Pronunciation scoring**: `Allosaurus` (universal IPA phone recognizer) + `eSpeak-ng` (G2P) + `panphon` (articulatory feature distance) + Needleman–Wunsch alignment → per-word scores, timestamps for tap-to-replay, and specific Hindi (*Nuqta*, *Mahaprana*, retroflex, *श-ष-स*) & English tips.
- **Acoustic voice metrics**: `Praat` (`praat-parselmouth`) → median pitch (`F0`), *Kharaj* pitch floor, semitone delta, longest voiced sustain (`Aakar`/MPT), pause count, speaking speed, and end-of-phrase volume drop.

Audio is processed in a temporary directory and **immediately deleted** after each request.

---

## Option A — Hugging Face Spaces (₹0 Free Tier: 2 vCPU, 16 GB RAM)
1. Create a new Space on [huggingface.co/spaces](https://huggingface.co/spaces) with SDK **Docker** and Hardware **CPU basic (free)**.
2. Push the contents of this `analyzer/` folder to that Space repo.
3. Wait for the Docker build (~3–5 min). Your HTTPS API will be live at:
   `https://<your-username>-<space-name>.hf.space`
4. Set `VITE_ANALYZER_URL=https://<your-username>-<space-name>.hf.space` in `web/.env`.
   *(Note: Free Spaces sleep after inactivity and wake automatically on the first request in ~15–30s.)*

## Option B — Modal (₹0 Upfront: $30/month free credit, scales to zero)
```bash
pip install modal
modal setup
cd analyzer
modal deploy modal_app.py
```
Copy the printed `*.modal.run` URL into `VITE_ANALYZER_URL` in `web/.env`.

## Option C — Local Development
```bash
cd analyzer
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# Optional: brew install espeak-ng ffmpeg
uvicorn main:app --host 127.0.0.1 --port 7860
```
Set `VITE_ANALYZER_URL=http://127.0.0.1:7860` in `web/.env`.

## Run Python Unit Tests (Zero external deps required)
```bash
python3 -m unittest analyzer/test_analyzer.py
```
