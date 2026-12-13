#!/usr/bin/env bash
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null || { echo "FFmpeg not found. Install: brew install ffmpeg  |  sudo apt install ffmpeg"; exit 1; }
[ -d .venv ] || python3 -m venv .venv
source .venv/bin/activate
pip install -q -r requirements.txt
HOST="${CUTROOM_HOST:-127.0.0.1}"
(sleep 2; (xdg-open http://127.0.0.1:8000 || open http://127.0.0.1:8000) >/dev/null 2>&1) &
python -m uvicorn app:app --host "$HOST" --port 8000
