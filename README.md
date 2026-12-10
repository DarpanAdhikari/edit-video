# Cutroom (local edition)

A video editor that runs on your own PC. The page is a simple editor; the heavy work is done by FFmpeg through a small Python server, so exports are much faster than recording in a browser.

## 1. Install (once)
- **Python 3.9 or newer**: https://www.python.org/downloads/ (on Windows tick "Add Python to PATH")
- **FFmpeg**
  - Windows: `winget install Gyan.FFmpeg` (then open a new terminal)
  - Mac: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`

## 2. Run
- Windows: double-click `run.bat`
- Mac/Linux: `./run.sh`

Your browser opens at http://127.0.0.1:8000. Drop a video, edit, press Export, then Download.
The server only listens on your own computer, and files stay in the `workspace` folder (delete it any time to free space).

## Features
Trim, crop, zoom, resize to presets or custom sizes, rotate, flip, speed (0.25x to 4x), volume, remove audio, brightness/contrast/saturation/hue/blur, fade in/out, text overlay, MP4 or WebM output, and an instant lossless trim (no re-encoding) when trimming is the only change.

## Make it faster with your graphics card
Set an environment variable before running:
- NVIDIA: `CUTROOM_ENCODER=h264_nvenc`
- Intel: `CUTROOM_ENCODER=h264_qsv`
- Mac: `CUTROOM_ENCODER=h264_videotoolbox`

Windows example: `set CUTROOM_ENCODER=h264_nvenc` then `run.bat` from the same window.

## Files
- `app.py`: server and FFmpeg command builder (the `build_cmd` function is where each edit becomes an FFmpeg filter)
- `static/index.html`: the editor page
- `requirements.txt`, `run.bat`, `run.sh`

## Notes
- The preview shows crop, rotation, flips and colour. Size, text, speed and fades appear in the exported file.
- Some formats (MOV, MKV, certain codecs) may not preview in the browser but still export.
- Text overlay uses a system font (Arial on Windows/Mac, DejaVu on Linux).
- Instant trim cuts at the nearest earlier keyframe, so the start can be a little early. Untick "Instant trim" for frame-accurate cuts (slower, re-encodes).
