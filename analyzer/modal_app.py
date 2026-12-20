"""
Alternative ₹0-upfront deployment on Modal ($30/mo free credit, scales to zero).
Deploy:
    pip install modal
    modal setup
    modal deploy modal_app.py
"""

import modal

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "espeak-ng", "libsndfile1")
    .pip_install(
        "fastapi>=0.115,<1",
        "python-multipart>=0.0.12",
        "allosaurus>=1.0.2",
        "panphon>=0.21.2",
        "praat-parselmouth>=0.4.5",
    )
    .run_commands('python -c "from allosaurus.app import read_recognizer; read_recognizer()"')
    .add_local_dir(".", remote_path="/root/app", ignore=[".venv", "__pycache__", "tests"])
)

app = modal.App("speech-voice-studio-analyzer", image=image)


@app.function(cpu=2.0, memory=2048, scaledown_window=120)
@modal.asgi_app()
def fastapi_app():
    import sys

    sys.path.insert(0, "/root/app")
    from main import app as web_app

    return web_app
