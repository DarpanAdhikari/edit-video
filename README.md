![Project Screenshot](https://media.licdn.com/dms/image/v2/D5622AQGwQt5C4AD1Sw/feedshare-shrink_800/B56aJvjCX1KcAg-/0/1797167785723?e=1798675200&v=beta&t=w96ZfWTysDaG40Z2Srprkfwnqxp1baz6uQ0TAb2Kw7g)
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
The server only listens on your own computer unless you set `CUTROOM_HOST`, and files stay in the `workspace` folder (delete it any time to free space).

## Share a room (edit together)
The first file you upload creates a room automatically and changes the address bar to `?room=xxxxxxxx`. Click the **Room** button in the header to copy that link.

Anyone who opens the link gets the same assets and timeline in their browser. Changes autosave and appear for everyone within a second or two, so two people can work on the same project from different machines. Each editor gets their own undo history; simultaneous edits to different clips are merged, and edits to the same clip resolve last-save-wins. Anyone with the link can edit — there are no accounts or passwords.

Rooms live in `workspace/rooms/<id>/` (`project.json` plus the room's uploads). Delete that folder to remove a room.

### Over the internet
Keep Cutroom running, then in another terminal run `./share.sh` (uses [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) or [ngrok](https://ngrok.com/download) if installed). It prints a temporary public `https://…` URL:
1. Open that public URL, upload or open your room there.
2. Copy the Room link and send it to the other editor.

The quick-tunnel URL changes every time you restart the tunnel, so send the latest link. For a permanent URL, deploy on a small server/VPS and start with `CUTROOM_HOST=0.0.0.0 ./run.sh`, behind HTTPS (e.g. Caddy or nginx).

## Features
Trim, crop, zoom, resize to presets or custom sizes, drag the preview frame to set a custom output size and aspect, rotate, flip, speed (0.25x to 4x), volume, remove audio, brightness/contrast/saturation/hue/blur, fade in/out, text overlay, MP4 or WebM output, and an instant lossless trim (no re-encoding) when trimming is the only change.

## Make it faster with your graphics card
Set an environment variable before running:
- NVIDIA: `CUTROOM_ENCODER=h264_nvenc`
- Intel: `CUTROOM_ENCODER=h264_qsv`
- Mac: `CUTROOM_ENCODER=h264_videotoolbox`

Windows example: `set CUTROOM_ENCODER=h264_nvenc` then `run.bat` from the same window.

## Files
- `app.py`: server, room storage, and FFmpeg command builder (the `build_cmd` function is where each edit becomes an FFmpeg filter)
- `static/index.html`: the editor page
- `requirements.txt`, `run.bat`, `run.sh`, `share.sh`
- `LICENSE`: MIT license terms

## Notes
- The preview shows crop, rotation, flips and colour. Size, text, speed and fades appear in the exported file.
- Some formats (MOV, MKV, certain codecs) may not preview in the browser but still export.
- Text overlay uses a system font (Arial on Windows/Mac, DejaVu on Linux).
- Instant trim cuts at the nearest earlier keyframe, so the start can be a little early. Untick "Instant trim" for frame-accurate cuts (slower, re-encodes).

## License
Copyright (c) 2026 darpanadhikari.com.np

Released under the [MIT License](LICENSE). You may use, copy, modify, merge, publish, distribute, sublicense, and sell copies of this software, provided the copyright notice and license text stay included. The software comes with no warranty.
