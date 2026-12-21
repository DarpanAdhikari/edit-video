# Copyright (c) 2026 darpanadhikari.com.np
# MIT License — see the LICENSE file.
"""Cutroom local server: FastAPI + FFmpeg. Run with run.bat (Windows) or run.sh (Mac/Linux)."""
import asyncio, json, math, os, re, secrets, shutil, struct, subprocess, threading, time, unicodedata, uuid, zlib
from functools import lru_cache
try:
    from PIL import ImageFont
except Exception:  # Pillow is optional; text wrapping falls back to glyph estimates
    ImageFont = None
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from timeline_time import normalize_frame_rate, parse_ffprobe_rational

BASE = Path(__file__).parent
WORK = BASE / "workspace"
ROOMS = WORK / "rooms"
(WORK / "uploads").mkdir(parents=True, exist_ok=True)
(WORK / "jobs").mkdir(exist_ok=True)
ROOMS.mkdir(parents=True, exist_ok=True)
FFMPEG = os.environ.get("FFMPEG", "ffmpeg")
FFPROBE = os.environ.get("FFPROBE", "ffprobe")
# libx264 (CPU, works everywhere). GPU options: h264_nvenc, h264_qsv, h264_videotoolbox
ENCODER = os.environ.get("CUTROOM_ENCODER", "libx264")
app = FastAPI(title="Cutroom")
JOBS: dict = {}
HEX32 = re.compile(r"[0-9a-f]{32}")
ROOM_RE = re.compile(r"[a-z0-9]{6,16}")
ROOM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"
ROOM_LOCKS: dict = {}
ROOM_LOCKS_GUARD = threading.Lock()
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}
IMAGE_CODECS = {"png", "mjpeg", "webp", "bmp", "gif"}


class Settings(BaseModel):
    id: str
    start: float = 0
    end: Optional[float] = None
    crop_x: float = 0
    crop_y: float = 0
    crop_w: float = 100
    crop_h: float = 100
    zoom: float = 100
    rotate: int = 0
    flip_h: bool = False
    flip_v: bool = False
    width: int = 0
    height: int = 0
    fit: str = "contain"
    bg: str = "#000000"
    brightness: float = 100
    contrast: float = 100
    saturation: float = 100
    hue: float = 0
    blur: float = 0
    fade: float = 0
    speed: float = 1
    volume: float = 100
    mute: bool = False
    text: str = ""
    text_size: float = 6
    text_color: str = "#ffffff"
    text_x: float = 50
    text_y: float = 88
    text_w: float = 70
    text_h: float = 14
    text_box: bool = True
    text_shape: str = ""
    text_bg: str = "#000000"
    text_bg_opacity: float = 55
    format: str = "mp4"
    quality: str = "balanced"
    lossless_trim: bool = True


class TimelineClip(BaseModel):
    id: str = ""
    asset_id: Optional[str] = None
    kind: str = "video"  # video | image | audio | text
    track: int = 0
    at: float = 0.0
    in_time: float = 0.0
    out_time: Optional[float] = None
    duration: float = 5.0
    x: float = 0.0
    y: float = 0.0
    w: float = 100.0
    h: float = 100.0
    fit: str = "contain"
    opacity: float = 100.0
    crop_x: float = 0.0
    crop_y: float = 0.0
    crop_w: float = 100.0
    crop_h: float = 100.0
    zoom: float = 100.0
    rotate: int = 0
    flip_h: bool = False
    flip_v: bool = False
    brightness: float = 100.0
    contrast: float = 100.0
    saturation: float = 100.0
    hue: float = 0.0
    blur: float = 0.0
    fade: float = 0.0
    fx_preset: str = "none"
    vignette: float = 0.0
    grain: float = 0.0
    sharpen: float = 0.0
    pixelate: float = 0.0
    motion: str = "none"
    trans_in: str = "none"
    trans_in_dur: float = 0.6
    trans_out: str = "none"
    trans_out_dur: float = 0.6
    custom_motion: Optional[dict] = None
    speed: float = 1.0
    volume: float = 100.0
    mute: bool = False
    text: str = ""
    text_size: float = 6.0
    text_color: str = "#ffffff"
    text_x: float = 50.0
    text_y: float = 50.0
    text_w: float = 70.0
    text_h: float = 14.0
    text_box: bool = True
    text_shape: str = ""
    text_bg: str = "#000000"
    text_bg_opacity: float = 55.0


class FrameRate(BaseModel):
    num: int = Field(default=30, gt=0)
    den: int = Field(default=1, gt=0)


class TimelineProject(BaseModel):
    clips: list[TimelineClip]
    width: int = 0
    height: int = 0
    bg: str = "#000000"
    frame_rate: FrameRate = Field(default_factory=FrameRate, alias="frameRate")
    format: str = "mp4"
    quality: str = "balanced"
    lossless_trim: bool = True
    tracks_muted: list[int] = []
    tracks_hidden: list[int] = []


class RoomSave(BaseModel):
    rev: int = 0
    project: dict


def probe(path: Path) -> dict:
    """Inspect a media file (video, image, or audio) via ffprobe."""
    r = subprocess.run([FFPROBE, "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(path)],
                       capture_output=True, text=True)
    if r.returncode:
        raise HTTPException(400, "That file is not a readable media file.")
    info = json.loads(r.stdout)
    streams = info.get("streams", [])
    vs = [s for s in streams if s.get("codec_type") == "video"]
    aus = [s for s in streams if s.get("codec_type") == "audio"]
    has_audio = any(s.get("codec_type") == "audio" for s in streams)
    stream_time_bases = [
        {"type": s.get("codec_type"), "time_base": parse_ffprobe_rational(s.get("time_base"))}
        for s in streams if s.get("codec_type") in ("video", "audio")
    ]
    dur = float(info.get("format", {}).get("duration", 0) or 0)
    ext = path.suffix.lower()

    if not vs:
        if not has_audio:
            raise HTTPException(400, "No video, image, or audio stream found in that file.")
        return {"kind": "audio", "duration": dur, "width": 0, "height": 0, "has_audio": True,
                "time_base": parse_ffprobe_rational(aus[0].get("time_base")) if aus else None,
                "stream_time_bases": stream_time_bases}

    v = vs[0]
    w, h = int(v["width"]), int(v["height"])
    rot = 0
    for sd in v.get("side_data_list", []):
        if "rotation" in sd:
            rot = int(sd["rotation"])
    rot = int(v.get("tags", {}).get("rotate", rot) or rot)
    if abs(rot) % 180 == 90:
        w, h = h, w

    is_image = ext in IMAGE_EXTS or (v.get("codec_name") in IMAGE_CODECS and not has_audio and dur <= 0.1)
    stream_rate = parse_ffprobe_rational(v.get("avg_frame_rate")) or parse_ffprobe_rational(v.get("r_frame_rate"))
    time_base = parse_ffprobe_rational(v.get("time_base"))
    if is_image:
        return {"kind": "image", "duration": dur if dur > 0.1 else 5.0, "width": w, "height": h,
                "has_audio": False, "frame_rate": None, "time_base": time_base,
                "stream_time_bases": stream_time_bases}
    return {"kind": "video", "duration": dur, "width": w, "height": h, "has_audio": has_audio,
            "frame_rate": stream_rate, "time_base": time_base, "stream_time_bases": stream_time_bases}


def room_dir(rid: str) -> Path:
    rid = (rid or "").strip().lower()
    if not ROOM_RE.fullmatch(rid):
        raise HTTPException(400, "Bad room id")
    return ROOMS / rid


def room_lock(rid: str) -> threading.Lock:
    with ROOM_LOCKS_GUARD:
        return ROOM_LOCKS.setdefault(rid, threading.Lock())


def load_room(rid: str) -> dict:
    path = room_dir(rid) / "project.json"
    if not path.exists():
        raise HTTPException(404, "Room not found. It may have been deleted.")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise HTTPException(500, "The room file is damaged.")
    if not isinstance(data, dict):
        raise HTTPException(500, "The room file is damaged.")
    return data


def write_room(rid: str, project: dict):
    d = room_dir(rid)
    d.mkdir(parents=True, exist_ok=True)
    tmp = d / "project.json.tmp"
    tmp.write_text(json.dumps(project, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for attempt in range(6):
        try:
            os.replace(tmp, d / "project.json")
            return
        except PermissionError:  # Windows may briefly lock the file while a reader has it open
            if attempt == 5:
                raise
            time.sleep(0.05)


def new_room_id() -> str:
    for _ in range(50):
        rid = "".join(secrets.choice(ROOM_ALPHABET) for _ in range(8))
        if not (ROOMS / rid).exists():
            return rid
    raise HTTPException(500, "Could not create a room id.")


def fresh_project(assets: Optional[list] = None) -> dict:
    now = time.time()
    return {
        "rev": 1,
        "created": now,
        "updated": now,
        "assets": assets or [],
        "tracks": [
            {"id": 1, "name": "Track 1 (Base)", "muted": False, "hidden": False},
            {"id": 2, "name": "Track 2 (Overlay)", "muted": False, "hidden": False},
        ],
        "nextTrackId": 3,
        "nextClipId": 1,
        "frameRate": {"num": 30, "den": 1},
        "canvas": {"width": 0, "height": 0, "bg": "#000000"},
        "clips": [],
    }


def upload_path(vid: str) -> Path:
    if not HEX32.fullmatch(vid):
        raise HTTPException(400, "Bad id")
    for folder in [WORK / "uploads", *sorted(ROOMS.glob("*/uploads"))]:
        found = list(folder.glob(vid + ".*"))
        if found:
            return found[0]
    raise HTTPException(404, "Asset not found. Upload it again.")


def even(n: float) -> int:
    return max(2, int(round(n)) // 2 * 2)


def esc_path(p: str) -> str:
    return p.replace("\\", "/").replace(":", "\\:")


def find_font(text: str = "") -> Optional[str]:
    candidates: list[str] = []
    devanagari = sum(1 for ch in (text or "") if 0x0900 <= ord(ch) <= 0x097F)
    latin = sum(1 for ch in (text or "") if ("A" <= ch <= "Z") or ("a" <= ch <= "z"))
    if devanagari and devanagari >= latin:
        # Windows Nirmala UI covers both Latin and Devanagari; Noto Devanagari on Linux covers Devanagari.
        candidates += [
            "C:/Windows/Fonts/NirmalaB.ttf", "C:/Windows/Fonts/Nirmala.ttf",
            "/System/Library/Fonts/Supplemental/Devanagari Sangam MN.ttc",
            "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf",
            "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
            "/usr/share/fonts/opentype/noto/NotoSansDevanagari-Bold.ttf",
        ]
    candidates += [
        "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/Library/Fonts/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return p
    return None


def atempo(sp: float) -> str:
    parts = []
    while sp > 2:
        parts.append("atempo=2.0"); sp /= 2
    while sp < 0.5:
        parts.append("atempo=0.5"); sp *= 2
    parts.append(f"atempo={sp:.4f}")
    return ",".join(parts)


def encode_args(ext: str, quality: str, has_audio: bool) -> list[str]:
    """Build video/audio codec flags shared by single-clip and timeline exports."""
    preset, crf = {"fast": ("ultrafast", 27), "balanced": ("veryfast", 23), "high": ("medium", 19)}.get(quality, ("veryfast", 23))
    cmd = []
    if ext == "webm":
        cmd += ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", str(crf + 8), "-row-mt", "1", "-cpu-used", "5", "-deadline", "good"]
        cmd += ["-c:a", "libopus"] if has_audio else ["-an"]
    else:
        if ENCODER == "libx264":
            cmd += ["-c:v", "libx264", "-preset", preset, "-crf", str(crf)]
        elif ENCODER == "h264_nvenc":
            cmd += ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", str(crf)]
        elif ENCODER == "h264_qsv":
            cmd += ["-c:v", "h264_qsv", "-global_quality", str(crf)]
        else:
            cmd += ["-c:v", ENCODER, "-b:v", "8M"]
        cmd += ["-pix_fmt", "yuv420p"]
        cmd += ["-c:a", "aac", "-b:a", "160k"] if has_audio else ["-an"]
        cmd += ["-movflags", "+faststart"]
    return cmd


def clip_spatial_filters(s, src_w: float, src_h: float) -> tuple[list[str], float, float, bool]:
    """Return crop, rotate, flip, and color/blur filters plus resulting pixel size."""
    vf = []
    cx, cy = max(0.0, s.crop_x / 100), max(0.0, s.crop_y / 100)
    cw, ch = min(max(0.05, s.crop_w / 100), 1 - cx), min(max(0.05, s.crop_h / 100), 1 - cy)
    z = max(1.0, s.zoom / 100)
    cropped = (cw, ch, cx, cy) != (1, 1, 0, 0) or z > 1
    px_w, px_h = src_w, src_h
    if cropped:
        w, h = cw / z, ch / z
        x, y = cx + cw * (1 - 1 / z) / 2, cy + ch * (1 - 1 / z) / 2
        vf.append(f"crop=trunc(iw*{w:.5f}/2)*2:trunc(ih*{h:.5f}/2)*2:iw*{x:.5f}:ih*{y:.5f}")
        px_w, px_h = px_w * w, px_h * h
    rot = s.rotate % 360
    vf += {0: [], 90: ["transpose=1"], 180: ["hflip", "vflip"], 270: ["transpose=2"]}.get(rot, [])
    if rot in (90, 270):
        px_w, px_h = px_h, px_w
    if s.flip_h:
        vf.append("hflip")
    if s.flip_v:
        vf.append("vflip")
    if (s.brightness, s.contrast, s.saturation) != (100, 100, 100):
        vf.append(f"eq=brightness={(s.brightness - 100) / 100 * 0.4:.3f}:contrast={s.contrast / 100:.3f}:saturation={s.saturation / 100:.3f}")
    if s.hue:
        vf.append(f"hue=h={s.hue:.1f}")
    if s.blur > 0:
        vf.append(f"gblur=sigma={s.blur:.1f}")
    fx = getattr(s, "fx_preset", "none")
    if fx == "vivid":
        vf.append("eq=contrast=1.18:saturation=1.42:brightness=0.02")
    elif fx == "bw":
        vf.append("hue=s=0,eq=contrast=1.25")
    elif fx == "vintage":
        vf.append("colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,eq=contrast=1.08")
    elif fx == "cinema":
        vf.append("colorbalance=rs=-.08:gs=.02:bs=.12:rh=.08:gh=.02:bh=-.06,eq=contrast=1.12:saturation=1.1")
    elif fx == "invert":
        vf.append("negate")
    if getattr(s, "sharpen", 0) > 0:
        vf.append(f"unsharp=5:5:{s.sharpen / 50:.2f}:5:5:0")
    if getattr(s, "vignette", 0) > 0:
        vf.append(f"vignette=angle={0.25 + 0.65 * min(100.0, s.vignette) / 100:.3f}")
    if getattr(s, "grain", 0) > 0:
        vf.append(f"noise=alls={max(1, int(min(100.0, s.grain) * 0.35))}:allf=t+u")
    return vf, max(2.0, px_w), max(2.0, px_h), cropped


TEXT_SHAPES = {"none", "rect", "rounded", "pill", "outline", "shadow", "bubble", "banner", "underline"}


def _clamp_num(value: object, low: float, high: float, default: float) -> float:
    try:
        n = float(value)
    except (TypeError, ValueError):
        n = default
    if not math.isfinite(n):
        n = default
    return max(low, min(high, n))


def _hex_rgb(value: object, fallback: tuple[int, int, int] = (0, 0, 0)) -> tuple[int, int, int]:
    raw = str(value or "").strip().lstrip("#")
    if len(raw) == 3:
        raw = "".join(ch * 2 for ch in raw)
    if len(raw) >= 6:
        try:
            return int(raw[0:2], 16), int(raw[2:4], 16), int(raw[4:6], 16)
        except ValueError:
            pass
    return fallback


def caption_shape_name(c: object) -> str:
    shape = str(getattr(c, "text_shape", "") or "")
    if shape in TEXT_SHAPES:
        return shape
    return "rounded" if getattr(c, "text_box", True) else "none"


class _ShapeCanvas:
    def __init__(self, width: int, height: int):
        self.width = max(1, int(width))
        self.height = max(1, int(height))
        self.buf = bytearray(self.width * self.height * 4)

    def span(self, y: int, x0: float, x1: float, rgba: tuple[int, int, int, int]):
        if y < 0 or y >= self.height:
            return
        start_x = max(0, int(math.ceil(x0)))
        end_x = min(self.width, int(math.floor(x1)))
        if end_x <= start_x:
            return
        color = bytes(max(0, min(255, int(v))) for v in rgba)
        offset = (y * self.width + start_x) * 4
        self.buf[offset:offset + (end_x - start_x) * 4] = color * (end_x - start_x)

    def rounded_rect(self, x: float, y: float, w: float, h: float, radius: float,
                     rgba: tuple[int, int, int, int]):
        if w <= 0 or h <= 0:
            return
        radius = max(0.0, min(float(radius), w / 2, h / 2))
        for row in range(int(math.floor(y)), int(math.ceil(y + h))):
            yy = row + 0.5 - y
            if yy < 0 or yy > h:
                continue
            if radius > 0 and yy < radius:
                dy = radius - yy
                inset = radius - math.sqrt(max(0.0, radius * radius - dy * dy))
            elif radius > 0 and yy > h - radius:
                dy = yy - (h - radius)
                inset = radius - math.sqrt(max(0.0, radius * radius - dy * dy))
            else:
                inset = 0.0
            self.span(row, x + inset, x + w - inset, rgba)

    def triangle_down(self, cx: float, base_y: float, half_base: float, tip_x: float, tip_y: float,
                      rgba: tuple[int, int, int, int]):
        tail_h = max(1e-6, tip_y - base_y)
        for row in range(int(math.floor(base_y)), int(math.ceil(tip_y))):
            yy = row + 0.5 - base_y
            if yy < 0 or yy > tail_h:
                continue
            t = yy / tail_h
            center = cx + (tip_x - cx) * t
            half = half_base * (1 - t)
            self.span(row, center - half, center + half, rgba)

    def banner(self, x: float, y: float, w: float, h: float, inset_frac: float,
               rgba: tuple[int, int, int, int]):
        for row in range(int(math.floor(y)), int(math.ceil(y + h))):
            yy = (row + 0.5 - y) / max(1e-6, h)
            if yy < 0 or yy > 1:
                continue
            inset = inset_frac * w * (1 - abs(2 * yy - 1))
            self.span(row, x + inset, x + w - inset, rgba)


def _write_rgba_png(path: Path, width: int, height: int, pixels: bytearray):
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride:(y + 1) * stride])
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
           + chunk(b"IEND", b""))
    path.write_bytes(png)


def write_caption_shape(path: Path, W: int, H: int, c: object) -> Optional[tuple[int, int]]:
    """Render a caption background shape to a transparent PNG and return its overlay position."""
    shape = caption_shape_name(c)
    if shape == "none":
        return None
    fs = max(8, int(H * _clamp_num(getattr(c, "text_size", 6), 1, 50, 6) / 100))
    bw = max(4, int(round(W * _clamp_num(getattr(c, "text_w", 70), 5, 100, 70) / 100)))
    bh = max(4, int(round(H * _clamp_num(getattr(c, "text_h", 14), 4, 100, 14) / 100)))
    cx = W * _clamp_num(getattr(c, "text_x", 50), -50, 150, 50) / 100
    cy = H * _clamp_num(getattr(c, "text_y", 50), -50, 150, 50) / 100
    x0 = int(round(cx - bw / 2))
    y0 = int(round(cy - bh / 2))
    r, g, b = _hex_rgb(getattr(c, "text_bg", "#000000"))
    opacity = _clamp_num(getattr(c, "text_bg_opacity", 55), 0, 100, 55) / 100
    alpha = int(round(opacity * 255))
    if alpha <= 0:
        return None

    if shape == "shadow":
        margin = int(round(fs * 0.6))
    elif shape == "bubble":
        margin = max(2, int(round(fs * 0.08)))
    else:
        margin = max(2, int(round(fs * 0.05)))
    tail_h = int(round(fs * 0.42)) if shape == "bubble" else 0
    png_w = max(1, bw + margin * 2)
    png_h = max(1, bh + margin * 2 + tail_h)
    canvas = _ShapeCanvas(png_w, png_h)
    bx, by = margin, margin

    if shape == "rect":
        canvas.rounded_rect(bx, by, bw, bh, 0, (r, g, b, alpha))
    elif shape == "rounded":
        radius = min(bh * 0.28, fs * 0.45, bw / 2, bh / 2)
        canvas.rounded_rect(bx, by, bw, bh, radius, (r, g, b, alpha))
    elif shape == "pill":
        canvas.rounded_rect(bx, by, bw, bh, bh / 2, (r, g, b, alpha))
    elif shape == "outline":
        radius = min(bh * 0.24, fs * 0.38, bw / 2, bh / 2)
        border = max(2, int(round(fs * 0.07)))
        canvas.rounded_rect(bx, by, bw, bh, radius, (r, g, b, alpha))
        inner_w, inner_h = bw - border * 2, bh - border * 2
        if inner_w > 0 and inner_h > 0:
            canvas.rounded_rect(bx + border, by + border, inner_w, inner_h, max(0.0, radius - border), (0, 0, 0, 0))
    elif shape == "shadow":
        radius = min(bh * 0.28, fs * 0.45, bw / 2, bh / 2)
        strength = min(1.0, opacity * 0.9 + 0.12)
        layers = [(fs * 0.22, 0.10, fs * 0.16), (fs * 0.12, 0.16, fs * 0.11), (0, 0.22, fs * 0.06)]
        for spread, mult, dy in layers:
            canvas.rounded_rect(
                bx - spread, by - spread + dy, bw + spread * 2, bh + spread * 2,
                radius + spread, (0, 0, 0, int(round(255 * strength * mult)))
            )
        canvas.rounded_rect(bx, by, bw, bh, radius, (r, g, b, int(round(alpha * 0.35))))
    elif shape == "bubble":
        radius = min(bh * 0.32, fs * 0.5, bw / 2, bh / 2)
        base_cx = bx + max(fs * 0.5, bw * 0.16)
        base_half = max(4.0, fs * 0.32)
        canvas.triangle_down(base_cx, by + bh - 1, base_half, base_cx, by + bh + tail_h, (r, g, b, alpha))
        canvas.rounded_rect(bx, by, bw, bh, radius, (r, g, b, alpha))
    elif shape == "banner":
        canvas.banner(bx, by, bw, bh, 0.07, (r, g, b, alpha))
    elif shape == "underline":
        bar_h = max(3, int(round(fs * 0.14)))
        canvas.rounded_rect(bx, by + bh - bar_h, bw, bar_h, bar_h / 2, (r, g, b, alpha))

    _write_rgba_png(path, png_w, png_h, canvas.buf)
    return x0 - margin, y0 - margin


def _char_width_units(ch: str) -> float:
    if unicodedata.combining(ch) or unicodedata.category(ch) in ("Mn", "Me", "Cf"):
        return 0.0
    if ch == " ":
        return 0.30
    code = ord(ch)
    if 0x0900 <= code <= 0x0DFF:
        return 0.58
    if ch.isupper():
        return 0.64
    if ch in "ilI.,;:'!|":
        return 0.28
    return 0.52


def _text_width_units(text: str) -> float:
    return sum(_char_width_units(ch) for ch in text)


def _text_clusters(word: str) -> list[str]:
    """Split a word into rough grapheme clusters so wrapping never tears a Devanagari conjunct apart."""
    clusters: list[str] = []
    for ch in word:
        if clusters:
            prev = clusters[-1][-1]
            cat = unicodedata.category(ch)
            if cat.startswith("M") or cat == "Cf" or prev == "\u094d" or prev in ("\u200c", "\u200d"):
                clusters[-1] += ch
                continue
        clusters.append(ch)
    return clusters


@lru_cache(maxsize=64)
def _caption_font(font_path: str, font_size: int):
    if ImageFont is None or not font_path:
        return None
    try:
        try:
            return ImageFont.truetype(font_path, font_size, layout_engine=ImageFont.Layout.RAQM)
        except Exception:
            return ImageFont.truetype(font_path, font_size)
    except Exception:
        return None


def measure_text_px(text: str, font_size: int, font_path: Optional[str] = None) -> float:
    font = _caption_font(font_path or find_font(text) or "", max(1, int(font_size)))
    if font is not None:
        try:
            return float(font.getlength(text))
        except Exception:
            pass
    # Conservative fallback when Pillow/font files are unavailable
    return _text_width_units(text) * max(1, font_size) * 1.12


def wrap_caption_text(text: str, max_width: float, font_size: int) -> str:
    """Wrap caption text to the available box width using real font metrics when available."""
    if not text or max_width <= 0:
        return text
    limit = max(1.0, float(max_width))
    font_path = find_font(text)
    fits = lambda s: measure_text_px(s, font_size, font_path) <= limit
    out: list[str] = []
    for para in str(text).splitlines() or [""]:
        if not para:
            out.append("")
            continue
        tokens: list[tuple[str, bool]] = []
        for wi, word in enumerate(para.split(" ")):
            if not word:
                tokens.append(("", wi > 0))
                continue
            if fits(word):
                tokens.append((word, wi > 0))
                continue
            chunks: list[str] = []
            current = ""
            for ch in _text_clusters(word):
                if current and not fits(current + ch):
                    chunks.append(current)
                    current = ch
                else:
                    current += ch
            if current:
                chunks.append(current)
            for ci, chunk in enumerate(chunks):
                tokens.append((chunk, wi > 0 and ci == 0))
        line = ""
        for chunk, space_before in tokens:
            sep = " " if (space_before and line) else ""
            trial = line + sep + chunk
            if line and not fits(trial):
                out.append(line)
                line = chunk
            else:
                line = trial
        out.append(line)
    return "\n".join(out)


def fit_caption_text(text: str, max_width: float, max_height: float, font_size: int) -> tuple[str, int]:
    """Wrap text and shrink font until the lines fit vertically inside the caption box."""
    fs = max(8, int(font_size))
    wrapped = wrap_caption_text(text.strip(), max_width, fs)
    for _ in range(24):
        wrapped = wrap_caption_text(text.strip(), max_width, fs)
        lines = max(1, wrapped.count("\n") + 1)
        if max_height <= 0 or lines * fs * 1.28 <= max_height or fs <= 8:
            return wrapped, fs
        fs = max(8, int(fs * 0.92))
    return wrapped, fs


_FFMPEG_FILTER_CACHE: dict[str, bool] = {}


def ffmpeg_has_filter(name: str) -> bool:
    if name not in _FFMPEG_FILTER_CACHE:
        try:
            out = subprocess.run([FFMPEG, "-hide_banner", "-filters"], capture_output=True,
                                 text=True, timeout=10).stdout
            _FFMPEG_FILTER_CACHE[name] = bool(re.search(rf"^\s*\S+\s+{re.escape(name)}\s", out, re.M))
        except Exception:
            _FFMPEG_FILTER_CACHE[name] = False
    return _FFMPEG_FILTER_CACHE[name]


@lru_cache(maxsize=64)
def font_line_ratio(font_path: Optional[str]) -> float:
    """Estimate libass's nominal font-size vs em-size ratio from the font's hhea metrics."""
    if not font_path:
        return 1.25
    try:
        data = Path(font_path).read_bytes()
        if data[:4] != b"ttcf":
            num_tables = struct.unpack(">H", data[4:6])[0]
            tables = {}
            for i in range(num_tables):
                tag, _chk, off, length = struct.unpack(">4sIII", data[12 + i * 16:12 + i * 16 + 16])
                tables[tag.decode("latin1")] = (off, length)
            head_off = tables["head"][0]
            units_per_em = struct.unpack(">H", data[head_off + 18:head_off + 20])[0]
            hhea_off = tables["hhea"][0]
            ascender, descender = struct.unpack(">hh", data[hhea_off + 4:hhea_off + 8])
            ratio = (ascender - descender) / units_per_em if units_per_em else 0
            if 0.5 < ratio < 3.0:
                return ratio
    except Exception:
        pass
    if ImageFont is not None:
        try:
            font = ImageFont.truetype(font_path, 100)
            ascent, descent = font.getmetrics()
            ratio = (ascent + descent) / 100.0
            if 0.5 < ratio < 3.0:
                return ratio
        except Exception:
            pass
    return 1.25


def ass_font_family(font_path: Optional[str]) -> str:
    if not font_path:
        return "Arial"
    name = Path(font_path).name.lower()
    if "notosansdevanagari" in name:
        return "Noto Sans Devanagari"
    if "notoserifdevanagari" in name:
        return "Noto Serif Devanagari"
    if "nirmala" in name:
        return "Nirmala UI"
    if "devanagarisangam" in name.replace(" ", ""):
        return "Devanagari Sangam MN"
    if "dejavusans" in name:
        return "DejaVu Sans"
    if "notosans" in name:
        return "Noto Sans"
    if "arial" in name:
        return "Arial"
    return Path(font_path).stem.replace("-", " ")


def ass_time(seconds: float) -> str:
    cs = max(0, int(round(seconds * 100)))
    hours, rem = divmod(cs, 360000)
    minutes, rem = divmod(rem, 6000)
    secs, cs = divmod(rem, 100)
    return f"{hours}:{minutes:02d}:{secs:02d}.{cs:02d}"


def ass_escape_text(text: str) -> str:
    safe = text.replace("{", "\\{").replace("}", "\\}")
    safe = safe.replace("\r\n", "\n").replace("\r", "\n")
    return safe.replace("\n", "\\N")


def ass_color_override(hex_color: str) -> str:
    r, g, b = _hex_rgb(hex_color, (255, 255, 255))
    return f"&H{b:02X}{g:02X}{r:02X}&"


def caption_ass_event(text: str, start: float, end: float, x: float, y: float,
                      font_size: float, color: str, fade_in: float = 0.0, fade_out: float = 0.0,
                      shadow: Optional[int] = None, font_path: Optional[str] = None) -> dict:
    """Build one libass event. libass scales Fontsize by the font's line height, so adjust it back to px."""
    font = font_path if font_path is not None else find_font(text)
    ratio = font_line_ratio(font) if font else 1.25
    return {
        "start": max(0.0, start),
        "end": max(start + 0.01, end),
        "x": x,
        "y": y,
        "font": ass_font_family(font),
        "font_size": max(8.0, font_size * ratio),
        "color": ass_color_override(color),
        "shadow": max(1, round(font_size / 24)) if shadow is None else shadow,
        "text": ass_escape_text(text),
        "fade_in": max(0.0, fade_in),
        "fade_out": max(0.0, fade_out),
    }


def write_caption_ass(path: Path, W: int, H: int, events: list[dict]) -> None:
    lines = [
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {W}",
        f"PlayResY: {H}",
        "WrapStyle: 2",
        "ScaledBorderAndShadow: yes",
        "YCbCr Matrix: TV.709",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: Caption,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H66000000,-1,0,0,0,100,100,0,0,1,0,1,5,0,0,0,1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    for ev in events:
        tags = [
            "\\an5",
            f"\\pos({ev['x']:.1f},{ev['y']:.1f})",
            f"\\fn{ev['font']}",
            f"\\fs{ev['font_size']:.2f}",
            "\\b1",
            f"\\c{ev['color']}",
            f"\\shad{ev['shadow']}",
        ]
        fade_in = max(0, int(round(ev.get("fade_in", 0) * 1000)))
        fade_out = max(0, int(round(ev.get("fade_out", 0) * 1000)))
        if fade_in or fade_out:
            tags.append(f"\\fad({fade_in},{fade_out})")
        lines.append(
            f"Dialogue: 0,{ass_time(ev['start'])},{ass_time(ev['end'])},Caption,,0,0,0,,"
            + "{" + "".join(tags) + "}" + ev["text"]
        )
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def drawtext_filter(text: str, text_file: Path, W: int, H: int, size_pct: float, color: str,
                    x_pct: float, y_pct: float, box: bool, enable: Optional[str] = None,
                    alpha_expr: Optional[str] = None, max_width: Optional[float] = None,
                    shadow: bool = False, font_size: Optional[int] = None) -> str:
    """Write text file and build a safe FFmpeg drawtext filter string."""
    fs = max(8, int(font_size)) if font_size is not None else max(8, int(H * size_pct / 100))
    rendered = text.strip()
    if max_width and max_width > 1:
        rendered = wrap_caption_text(rendered, max_width, fs)
    text_file.write_text(rendered, encoding="utf-8")
    dt = (f"drawtext=textfile={text_file.name}:fontcolor=0x{color.lstrip('#')[:6]}:fontsize={fs}"
          f":x={W * x_pct / 100:.1f}-text_w/2:y={H * y_pct / 100:.1f}-text_h/2")
    if max_width and max_width > 1:
        dt += f":text_align=center:line_spacing={max(2, int(round(fs * 0.08)))}"
    if shadow:
        dt += f":shadowcolor=black@0.45:shadowx={max(1, fs // 24)}:shadowy={max(1, fs // 24)}"
    if box:
        dt += f":box=1:boxcolor=black@0.55:boxborderw={max(4, fs // 4)}"
    font = find_font(rendered)
    if font:
        dt += f":fontfile='{esc_path(font)}'"
    if alpha_expr:
        dt += f":alpha='{alpha_expr}'"
    if enable:
        dt += f":enable='{enable}'"
    return dt


def custom_motion_expr(motion: dict, axis: str, canvas_size: int, at: float) -> Optional[str]:
    """Build an FFmpeg overlay expression for a clip's custom waypoint path."""
    if not isinstance(motion, dict) or not motion.get("enabled"):
        return None
    raw = motion.get("points") or []
    points = []
    for point in raw:
        try:
            points.append({"t": max(0.0, float(point["t"])), axis: max(0.0, min(100.0, float(point[axis])))})
        except (KeyError, TypeError, ValueError):
            continue
    points.sort(key=lambda p: p["t"])
    if len(points) < 2:
        return None
    first, last = points[0]["t"], points[-1]["t"]
    span = max(0.01, float(motion.get("duration") or (last - first)), last - first)
    local = f"max(0\\,t-{at:.6f})"
    mode = motion.get("mode", "once")
    if mode == "loop":
        mapped = f"{first:.6f}+mod({local}\\,{span:.6f})"
    elif mode == "reverse":
        mapped = f"{first + span:.6f}-mod({local}\\,{span:.6f})"
    elif mode == "pingpong":
        cycle = f"mod({local}\\,{span * 2:.6f})"
        mapped = f"{first:.6f}+if(lte({cycle}\\,{span:.6f})\\,{cycle}\\,{span * 2:.6f}-{cycle})"
    else:
        mapped = f"min({last:.6f}\\,{first:.6f}+{local})"
    scale = canvas_size / 100.0
    expr = f"{points[-1][axis] * scale:.6f}"
    for i in range(len(points) - 2, -1, -1):
        a, b = points[i], points[i + 1]
        dt = max(0.001, b["t"] - a["t"])
        start = a[axis] * scale
        delta = (b[axis] - a[axis]) * scale
        linear = f"{start:.6f}+({mapped}-{a['t']:.6f})*{delta / dt:.6f}"
        expr = f"if(lt({mapped}\\,{b['t']:.6f})\\,{linear}\\,{expr})"
    return expr


def build_cmd(s: Settings, meta: dict, src: Path, dst: Path, jobdir: Path):
    start = max(0.0, s.start)
    end = min(s.end or meta["duration"], meta["duration"])
    dur_in = max(0.1, end - start)
    sp = max(0.25, min(4.0, s.speed))
    out_dur = dur_in / sp
    head = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats",
            "-ss", f"{start:.3f}", "-t", f"{dur_in:.3f}", "-i", str(src)]
    ext = "webm" if s.format == "webm" else "mp4"

    vf, px_w, px_h, cropped = clip_spatial_filters(s, meta["width"], meta["height"])
    untouched = (not cropped and s.rotate % 360 == 0 and not s.flip_h and not s.flip_v and not s.width and not s.height
                 and sp == 1 and s.volume == 100 and not s.mute and s.brightness == 100 and s.contrast == 100
                 and s.saturation == 100 and s.hue == 0 and s.blur == 0 and s.fade == 0 and not s.text.strip())
    if untouched and s.lossless_trim and ext == "mp4":
        return head + ["-c", "copy", "-avoid_negative_ts", "make_zero", "-movflags", "+faststart", str(dst)], out_dur, "copy"

    if s.width and s.height:
        W, H = even(s.width), even(s.height)
    else:
        k = min(1.0, 1920 / max(px_w, px_h))
        W, H = even(px_w * k), even(px_h * k)
    bg = "0x" + s.bg.lstrip("#")[:6]
    if s.fit == "stretch":
        vf.append(f"scale={W}:{H}")
    elif s.fit == "cover":
        vf.append(f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}")
    else:
        vf.append(f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color={bg}")
    vf.append("setsar=1")
    if sp != 1:
        vf.append(f"setpts=PTS/{sp}")
    f = max(0.0, min(s.fade, out_dur / 2))
    if f > 0:
        vf.append(f"fade=t=in:st=0:d={f:.2f},fade=t=out:st={out_dur - f:.2f}:d={f:.2f}")
    cmd = head + ["-vf", ",".join(vf)]
    if s.text.strip():
        shape_name = caption_shape_name(s)
        box_w = max(1.0, W * _clamp_num(s.text_w, 5, 100, 70) / 100)
        box_h = max(1.0, H * _clamp_num(s.text_h, 4, 100, 14) / 100)
        base_fs = max(8, int(H * _clamp_num(s.text_size, 1, 50, 6) / 100))
        text_pad_x = max(8.0, base_fs * 0.75) if shape_name != "banner" else max(10.0, box_w * 0.085)
        max_text_w = max(8.0, box_w - text_pad_x * 2)
        wrapped, fit_fs = fit_caption_text(s.text, max_text_w, box_h * 0.94, base_fs)
        shape_pos = write_caption_shape(jobdir / "shape.png", W, H, s) if shape_name != "none" else None
        use_ass_text = ffmpeg_has_filter("ass")
        if shape_pos or use_ass_text:
            fc = [f"[0:v]{','.join(vf)}" + (",format=rgba" if shape_pos else "") + "[vbase]"]
            cur = "vbase"
            extra_inputs: list[str] = []
            if shape_pos:
                extra_inputs += ["-loop", "1", "-framerate", "25", "-t", f"{out_dur:.3f}",
                                 "-i", str(jobdir / "shape.png")]
                fc.append("[1:v]format=rgba,setpts=PTS-STARTPTS[shape]")
                fc.append(f"[{cur}][shape]overlay=x={shape_pos[0]}:y={shape_pos[1]}:eof_action=pass[vshape]")
                cur = "vshape"
            if use_ass_text:
                ev = caption_ass_event(wrapped, 0, out_dur, W * s.text_x / 100, H * s.text_y / 100,
                                       fit_fs, s.text_color)
                write_caption_ass(jobdir / "captions.ass", W, H, [ev])
                fc.append(f"[{cur}]ass=captions.ass[vtext]")
                cur = "vtext"
            else:
                dt = drawtext_filter(s.text, jobdir / "text.txt", W, H, s.text_size, s.text_color,
                                     s.text_x, s.text_y, False, max_width=max_text_w, shadow=True, font_size=fit_fs)
                fc.append(f"[{cur}]{dt}[vtext]")
                cur = "vtext"
            fc.append(f"[{cur}]format=yuv420p[vout]")
            cmd = head + extra_inputs + ["-filter_complex", ";".join(fc), "-map", "[vout]"]
        else:
            vf.append(drawtext_filter(s.text, jobdir / "text.txt", W, H, s.text_size, s.text_color,
                                      s.text_x, s.text_y, s.text_box))
            cmd = head + ["-vf", ",".join(vf)]
    use_audio = meta["has_audio"] and not s.mute
    if use_audio:
        af = []
        if sp != 1:
            af.append(atempo(sp))
        if s.volume != 100:
            af.append(f"volume={s.volume / 100:.2f}")
        if f > 0:
            af.append(f"afade=t=in:st=0:d={f:.2f},afade=t=out:st={out_dur - f:.2f}:d={f:.2f}")
        if af:
            cmd += ["-af", ",".join(af)]
    cmd += encode_args(ext, s.quality, use_audio)
    return cmd + [str(dst)], out_dur, "encode"


def is_single_lossless_clip(p: TimelineProject, resolved: list[dict]) -> bool:
    if len(resolved) != 1 or not p.lossless_trim or p.format == "webm" or p.width or p.height:
        return False
    item = resolved[0]
    c: TimelineClip = item["clip"]
    if c.kind != "video" or c.at > 0.01 or c.x != 0 or c.y != 0 or c.w != 100 or c.h != 100 or c.opacity != 100:
        return False
    return (c.crop_x == 0 and c.crop_y == 0 and c.crop_w == 100 and c.crop_h == 100 and c.zoom == 100
            and c.rotate % 360 == 0 and not c.flip_h and not c.flip_v and c.speed == 1
            and c.volume == 100 and not c.mute and c.brightness == 100 and c.contrast == 100
            and c.saturation == 100 and c.hue == 0 and c.blur == 0 and c.fade == 0
            and c.fx_preset == "none" and c.vignette == 0 and c.grain == 0 and c.sharpen == 0
            and c.pixelate == 0 and c.motion == "none" and c.trans_in == "none" and c.trans_out == "none")


XFADE_IN = {"fade", "wipeleft", "wiperight", "wipeup", "wipedown", "slideleft", "slideright", "slideup", "slidedown", "circleopen", "zoomin", "dissolve"}
XFADE_OUT = {"fade", "wipeleft", "wiperight", "wipeup", "wipedown", "slideleft", "slideright", "slideup", "slidedown", "circleclose", "dissolve"}


def build_timeline_cmd(p: TimelineProject, dst: Path, jobdir: Path):
    """Build an FFmpeg filter_complex command for a multi-track timeline project."""
    try:
        fps_num, fps_den = normalize_frame_rate(p.frame_rate.num, p.frame_rate.den)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    fps = f"{fps_num}/{fps_den}" if fps_den != 1 else str(fps_num)
    frame_time_base = f"{fps_den}/{fps_num}"
    project_frame = fps_den / fps_num
    hidden = set(p.tracks_hidden)
    muted_tracks = set(p.tracks_muted)
    resolved = []
    for idx, c in enumerate(p.clips):
        is_vis = c.kind in ("video", "image", "text") and c.track not in hidden
        is_aud = c.kind in ("video", "audio") and not c.mute and c.track not in muted_tracks
        if not is_vis and not is_aud:
            continue
        if c.kind == "text":
            if not c.text.strip():
                continue
            dur = max(project_frame, c.duration)
            resolved.append({"idx": idx, "clip": c, "src": None, "meta": None, "in_t": 0.0,
                             "src_dur": dur, "out_dur": dur, "vis": is_vis, "aud": False})
            continue
        if not c.asset_id:
            raise HTTPException(400, f"Clip {idx} missing asset_id")
        src = upload_path(c.asset_id)
        meta = probe(src)
        if c.kind == "image" or meta["kind"] == "image":
            dur = max(project_frame, c.duration)
            resolved.append({"idx": idx, "clip": c, "src": src, "meta": meta, "in_t": 0.0,
                             "src_dur": dur, "out_dur": dur, "vis": is_vis, "aud": False})
        else:
            in_t = max(0.0, c.in_time)
            out_t = min(c.out_time if c.out_time is not None else meta["duration"], meta["duration"])
            source_frame = project_frame
            if meta.get("frame_rate"):
                try:
                    source_rate = meta["frame_rate"]
                    source_frame = source_rate["den"] / source_rate["num"]
                except (KeyError, TypeError, ZeroDivisionError):
                    pass
            src_dur = max(source_frame, out_t - in_t)
            sp = max(0.25, min(4.0, c.speed))
            out_dur = src_dur / sp
            resolved.append({"idx": idx, "clip": c, "src": src, "meta": meta, "in_t": in_t,
                             "src_dur": src_dur, "out_dur": out_dur,
                             "vis": is_vis and meta["kind"] == "video",
                             "aud": is_aud and meta["has_audio"]})

    if not resolved:
        raise HTTPException(400, "Timeline has no active clips to export.")

    if is_single_lossless_clip(p, resolved):
        it = resolved[0]
        c = it["clip"]
        s = Settings(id=c.asset_id, start=it["in_t"], end=it["in_t"] + it["src_dur"],
                     format=p.format, quality=p.quality, lossless_trim=True)
        return build_cmd(s, it["meta"], it["src"], dst, jobdir)

    # Sort visual items bottom-to-top by track, then start time, then original order
    resolved.sort(key=lambda r: (r["clip"].track, r["clip"].at, r["idx"]))
    total_dur = max(max(0.0, r["clip"].at) + r["out_dur"] for r in resolved)
    total_dur = max(project_frame, total_dur)

    # Canvas size
    if p.width and p.height:
        W, H = even(p.width), even(p.height)
    else:
        first_vis = next((r for r in resolved if r["vis"] and r["meta"]), None)
        if first_vis:
            _, px_w, px_h, _ = clip_spatial_filters(first_vis["clip"], first_vis["meta"]["width"], first_vis["meta"]["height"])
            k = min(1.0, 1920 / max(px_w, px_h))
            W, H = even(px_w * k), even(px_h * k)
        else:
            W, H = 1280, 720

    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats"]
    input_idx = {}
    next_in = 0
    for r in resolved:
        if r["src"] is None:
            continue
        c = r["clip"]
        if c.kind == "image" or (r["meta"] and r["meta"]["kind"] == "image"):
            cmd += ["-loop", "1", "-framerate", str(fps), "-t", f"{r['out_dur']:.3f}", "-i", str(r["src"])]
        else:
            cmd += ["-ss", f"{r['in_t']:.3f}", "-t", f"{r['src_dur']:.3f}", "-i", str(r["src"])]
        input_idx[r["idx"]] = next_in
        next_in += 1

    bg = "0x" + p.bg.lstrip("#")[:6]
    fc = [f"color=c={bg}:s={W}x{H}:d={total_dur:.3f}:r={fps},format=rgba,settb={frame_time_base}[v0]"]
    v_cur = "v0"
    v_step = 0
    a_labels = []
    ass_events: list[dict] = []
    use_ass_text = ffmpeg_has_filter("ass")

    for r in resolved:
        c: TimelineClip = r["clip"]
        at = max(0.0, c.at)
        dur = r["out_dur"]
        end_t = at + dur

        # Compute transition durations (clamped so in + out <= dur - 0.05)
        d_in = min(max(0.05, c.trans_in_dur), dur * 0.48) if c.trans_in != "none" else 0.0
        d_out = min(max(0.05, c.trans_out_dur), dur * 0.48) if c.trans_out != "none" else 0.0
        if c.fade > 0:
            if d_in == 0:
                d_in = min(c.fade, dur * 0.48)
            if d_out == 0:
                d_out = min(c.fade, dur * 0.48)

        if r["vis"] and c.kind == "text":
            shape_name = caption_shape_name(c)
            box_w = max(1.0, W * _clamp_num(c.text_w, 5, 100, 70) / 100)
            box_h = max(1.0, H * _clamp_num(c.text_h, 4, 100, 14) / 100)
            base_fs = max(8, int(H * _clamp_num(c.text_size, 1, 50, 6) / 100))
            text_pad_x = max(8.0, base_fs * 0.75) if shape_name != "banner" else max(10.0, box_w * 0.085)
            max_text_w = max(8.0, box_w - text_pad_x * 2)
            wrapped, fit_fs = fit_caption_text(c.text, max_text_w, box_h * 0.94, base_fs)

            # Background shape is rendered as a transparent PNG and overlaid under the text
            shape_pos = write_caption_shape(jobdir / f"shape_{r['idx']}.png", W, H, c) if shape_name != "none" else None
            if shape_pos:
                cmd += ["-loop", "1", "-framerate", str(fps), "-t", f"{dur:.3f}", "-i", str(jobdir / f"shape_{r['idx']}.png")]
                shape_in = next_in
                next_in += 1
                sf = ["format=rgba", f"settb={frame_time_base}"]
                if d_in > 0.04:
                    sf.append(f"fade=t=in:st=0:d={d_in:.3f}:alpha=1")
                if d_out > 0.04:
                    sf.append(f"fade=t=out:st={max(0.0, dur - d_out):.3f}:d={d_out:.3f}:alpha=1")
                sf.append("setpts=PTS-STARTPTS")
                shape_lbl = f"shape{r['idx']}"
                fc.append(f"[{shape_in}:v]{','.join(sf)}[{shape_lbl}]")
                if at > 0:
                    shifted_shape = f"{shape_lbl}_at"
                    fc.append(f"[{shape_lbl}]setpts=PTS+{at:.3f}/TB[{shifted_shape}]")
                    shape_lbl = shifted_shape
                v_step += 1
                v_next = f"v{v_step}"
                fc.append(
                    f"[{v_cur}][{shape_lbl}]overlay=x={shape_pos[0]}:y={shape_pos[1]}:"
                    f"enable='between(t,{at:.3f},{end_t:.3f})':eof_action=pass[{v_next}]"
                )
                v_cur = v_next

            if use_ass_text:
                # libass (HarfBuzz) shapes Devanagari/Indic conjuncts correctly; drawtext does not.
                ass_events.append(caption_ass_event(
                    wrapped, at, end_t, W * c.text_x / 100, H * c.text_y / 100,
                    fit_fs, c.text_color,
                    fade_in=d_in if d_in > 0.04 else 0.0,
                    fade_out=d_out if d_out > 0.04 else 0.0,
                ))
                continue

            v_step += 1
            v_next = f"v{v_step}"
            alpha_expr = None
            if d_in > 0 or d_out > 0:
                in_part = f"if(lt(t-{at:.3f},{d_in:.3f}),(t-{at:.3f})/{d_in:.3f}," if d_in > 0 else ""
                out_part = f"if(gt(t-{at:.3f},{dur - d_out:.3f}),({end_t:.3f}-t)/{d_out:.3f},1)" if d_out > 0 else "1"
                alpha_expr = (in_part + out_part + (")" if d_in > 0 else ""))
            dt = drawtext_filter(c.text, jobdir / f"text_{r['idx']}.txt", W, H, c.text_size, c.text_color,
                                 c.text_x, c.text_y, False, enable=f"between(t,{at:.3f},{end_t:.3f})",
                                 alpha_expr=alpha_expr, max_width=max_text_w, shadow=True, font_size=fit_fs)
            fc.append(f"[{v_cur}]{dt}[{v_next}]")
            v_cur = v_next
            continue

        if r["vis"] and r["meta"]:
            in_i = input_idx[r["idx"]]
            vf, _, _, _ = clip_spatial_filters(c, r["meta"]["width"], r["meta"]["height"])
            sp = max(0.25, min(4.0, c.speed))
            is_img = c.kind == "image" or r["meta"]["kind"] == "image"
            if not is_img:
                vf.insert(0, "setpts=PTS-STARTPTS" if sp == 1 else f"setpts=(PTS-STARTPTS)/{sp:.4f}")
                vf.append(f"fps={fps}")
            else:
                vf.append("setpts=PTS-STARTPTS")
            box_w = even(max(2, W * max(1.0, c.w) / 100))
            box_h = even(max(2, H * max(1.0, c.h) / 100))
            pos_x = int(round(W * c.x / 100))
            pos_y = int(round(H * c.y / 100))
            vf.append("format=rgba")
            if c.fit == "stretch":
                vf.append(f"scale={box_w}:{box_h}")
            elif c.fit == "cover":
                vf.append(f"scale={box_w}:{box_h}:force_original_aspect_ratio=increase,crop={box_w}:{box_h}")
            else:
                vf.append(f"scale={box_w}:{box_h}:force_original_aspect_ratio=decrease,"
                          f"pad={box_w}:{box_h}:(ow-iw)/2:(oh-ih)/2:color=0x00000000")
            vf.append("setsar=1")

            if c.pixelate > 0:
                bs = max(2, int(round(2 + min(100.0, c.pixelate) / 100 * 28)))
                vf.append(f"scale=max(2\\,trunc(iw/{bs}/2)*2):max(2\\,trunc(ih/{bs}/2)*2):flags=neighbor,"
                          f"scale={box_w}:{box_h}:flags=neighbor")

            if c.motion == "zoom_in":
                vf.append(f"scale=w='trunc({box_w}*(1+0.18*min(1,t/{dur:.3f}))/2)*2':"
                          f"h='trunc({box_h}*(1+0.18*min(1,t/{dur:.3f}))/2)*2':eval=frame,"
                          f"crop={box_w}:{box_h}:(iw-{box_w})/2:(ih-{box_h})/2")
            elif c.motion == "zoom_out":
                vf.append(f"scale=w='trunc({box_w}*(1.18-0.18*min(1,t/{dur:.3f}))/2)*2':"
                          f"h='trunc({box_h}*(1.18-0.18*min(1,t/{dur:.3f}))/2)*2':eval=frame,"
                          f"crop={box_w}:{box_h}:(iw-{box_w})/2:(ih-{box_h})/2")
            elif c.motion == "pan_left":
                pw, ph = even(box_w * 1.18), even(box_h * 1.18)
                vf.append(f"scale={pw}:{ph},crop={box_w}:{box_h}:'(iw-{box_w})*(1-min(1,t/{dur:.3f}))':'(ih-{box_h})/2'")
            elif c.motion == "pan_right":
                pw, ph = even(box_w * 1.18), even(box_h * 1.18)
                vf.append(f"scale={pw}:{ph},crop={box_w}:{box_h}:'(iw-{box_w})*min(1,t/{dur:.3f})':'(ih-{box_h})/2'")

            if c.opacity < 100:
                op = max(0.0, min(1.0, c.opacity / 100))
                vf.append(f"colorchannelmixer=aa={op:.3f}")

            # Handle fadeblack / plain fade vs xfade transitions
            if c.trans_in == "fadeblack" and d_in > 0.04:
                vf.append(f"fade=t=in:st=0:d={d_in:.3f}")
            elif c.trans_in == "none" and c.fade > 0:
                f_in = max(0.0, min(c.fade, dur / 2))
                if f_in > 0.04:
                    vf.append(f"fade=t=in:st=0:d={f_in:.2f}:alpha=1")

            if c.trans_out == "fadeblack" and d_out > 0.04:
                vf.append(f"fade=t=out:st={dur - d_out:.3f}:d={d_out:.3f}")
            elif c.trans_out == "none" and c.fade > 0:
                f_out = max(0.0, min(c.fade, dur / 2))
                if f_out > 0.04:
                    vf.append(f"fade=t=out:st={dur - f_out:.2f}:d={f_out:.2f}:alpha=1")

                vf.append(f"settb={frame_time_base}")
            c_lbl = f"c{r['idx']}"
            fc.append(f"[{in_i}:v]{','.join(vf)}[{c_lbl}]")

            if c.trans_in in XFADE_IN and d_in > 0.04:
                tin_lbl = f"tin_{r['idx']}"
                next_lbl = f"{c_lbl}_in"
                fc.append(f"color=c=0x00000000:s={box_w}x{box_h}:d={d_in:.3f}:r={fps},format=rgba,settb={frame_time_base}[{tin_lbl}]")
                fc.append(f"[{tin_lbl}][{c_lbl}]xfade=transition={c.trans_in}:duration={d_in:.3f}:offset=0.0[{next_lbl}]")
                c_lbl = next_lbl

            if c.trans_out in XFADE_OUT and d_out > 0.04:
                tout_lbl = f"tout_{r['idx']}"
                next_lbl = f"{c_lbl}_out"
                fc.append(f"color=c=0x00000000:s={box_w}x{box_h}:d={d_out:.3f}:r={fps},format=rgba,settb={frame_time_base}[{tout_lbl}]")
                fc.append(f"[{c_lbl}][{tout_lbl}]xfade=transition={c.trans_out}:duration={d_out:.3f}:offset={dur - d_out:.3f}[{next_lbl}]")
                c_lbl = next_lbl

            if at > 0:
                shifted = f"{c_lbl}_at"
                fc.append(f"[{c_lbl}]setpts=PTS+{at:.3f}/TB[{shifted}]")
                c_lbl = shifted

            v_step += 1
            v_next = f"v{v_step}"
            x_expr = custom_motion_expr(c.custom_motion, "x", W, at) if c.kind == "image" else None
            y_expr = custom_motion_expr(c.custom_motion, "y", H, at) if c.kind == "image" else None
            overlay_x = f"'{x_expr}'" if x_expr else str(pos_x)
            overlay_y = f"'{y_expr}'" if y_expr else str(pos_y)
            fc.append(f"[{v_cur}][{c_lbl}]overlay=x={overlay_x}:y={overlay_y}:enable='between(t,{at:.3f},{end_t:.3f})':eof_action=pass[{v_next}]")
            v_cur = v_next

        if r["aud"]:
            in_i = input_idx[r["idx"]]
            sp = max(0.25, min(4.0, c.speed))
            af = ["asetpts=PTS-STARTPTS"]
            if sp != 1:
                af.append(atempo(sp))
            if c.volume != 100:
                af.append(f"volume={c.volume / 100:.2f}")
            if d_in > 0.04:
                af.append(f"afade=t=in:st=0:d={d_in:.3f}")
            if d_out > 0.04:
                af.append(f"afade=t=out:st={dur - d_out:.3f}:d={d_out:.3f}")
            af.append("aformat=sample_rates=44100:channel_layouts=stereo")
            if at > 0:
                ms = int(round(at * 1000))
                af.append(f"adelay={ms}:all=1")
            a_lbl = f"a{r['idx']}"
            fc.append(f"[{in_i}:a]{','.join(af)}[{a_lbl}]")
            a_labels.append(f"[{a_lbl}]")

    if ass_events:
        write_caption_ass(jobdir / "captions.ass", W, H, ass_events)
        v_step += 1
        v_next = f"v{v_step}"
        fc.append(f"[{v_cur}]ass=captions.ass[{v_next}]")
        v_cur = v_next
    fc.append(f"[{v_cur}]format=yuv420p[vout]")
    maps = ["-map", "[vout]"]
    if len(a_labels) == 1:
        maps += ["-map", a_labels[0]]
    elif len(a_labels) > 1:
        fc.append(f"{''.join(a_labels)}amix=inputs={len(a_labels)}:duration=longest:normalize=0:dropout_transition=0[aout]")
        maps += ["-map", "[aout]"]

    ext = "webm" if p.format == "webm" else "mp4"
    cmd += ["-filter_complex", ";".join(fc)] + maps + ["-t", f"{total_dur:.3f}"] + encode_args(ext, p.quality, bool(a_labels))
    return cmd + [str(dst)], total_dur, "timeline"


def run_job(job_id: str, builder, ext: str, name: str):
    job = JOBS[job_id]
    jobdir = WORK / "jobs" / job_id
    jobdir.mkdir(exist_ok=True)
    dst = jobdir / f"output.{ext}"
    try:
        cmd, out_dur, mode = builder(dst, jobdir)
        job["mode"] = mode
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=jobdir)
        log = []
        for line in proc.stdout:
            line = line.strip()
            if line.startswith("out_time_us="):
                try:
                    job["progress"] = min(0.99, int(line.split("=")[1]) / 1e6 / max(0.1, out_dur))
                except ValueError:
                    pass
            elif not re.fullmatch(r"[a-z_0-9]+=\S*", line):
                log.append(line)
        if proc.wait() != 0 or not dst.exists():
            raise RuntimeError("\n".join(log[-8:]) or "FFmpeg failed")
        job.update(status="done", progress=1.0, file=str(dst), filename=f"{name}-edited.{ext}")
    except Exception as e:
        job.update(status="error", error=str(e))


@app.get("/api/health")
def health():
    return {"ffmpeg": bool(shutil.which(FFMPEG)), "ffprobe": bool(shutil.which(FFPROBE)), "encoder": ENCODER}


@app.post("/api/upload")
async def upload(file: UploadFile = File(...), room: str = Form("")):
    aid = uuid.uuid4().hex
    ext = Path(file.filename or "video.mp4").suffix.lower()[:8] or ".mp4"
    created = False
    if room.strip():
        rid = room.strip().lower()
        d = room_dir(rid)
        if not (d / "project.json").exists():
            raise HTTPException(404, "Room not found. It may have been deleted.")
    else:
        rid = new_room_id()
        d = ROOMS / rid
        created = True
    updir = d / "uploads"
    updir.mkdir(parents=True, exist_ok=True)
    path = updir / f"{aid}{ext}"
    with open(path, "wb") as out:
        while chunk := await file.read(1 << 20):
            out.write(chunk)
    try:
        meta = probe(path)
    except HTTPException:
        path.unlink(missing_ok=True)
        if created:
            shutil.rmtree(d, ignore_errors=True)
        raise
    asset = {"id": aid, "name": Path(file.filename or "asset").stem, "url": f"/api/asset/{aid}", **meta}
    result = {**asset, "room": rid}
    if created:
        with room_lock(rid):
            write_room(rid, fresh_project([asset]))
        result["rev"] = 1
    return result


@app.get("/api/library")
def library():
    """List saved editable rooms and completed export files."""
    projects = []
    for folder in ROOMS.iterdir():
        if not folder.is_dir() or not ROOM_RE.fullmatch(folder.name):
            continue
        try:
            data = load_room(folder.name)
        except HTTPException:
            continue
        assets = data.get("assets") or []
        clips = data.get("clips") or []
        visual = next((a for a in assets if a.get("kind") in ("image", "video")), None)
        projects.append({
            "id": folder.name,
            "name": (assets[0].get("name") if assets else "Untitled project") or "Untitled project",
            "assets": len(assets),
            "clips": len(clips),
            "updated": data.get("updated", data.get("created", folder.stat().st_mtime)),
            "preview": f"/api/room/{folder.name}/preview" if visual else None,
        })
    projects.sort(key=lambda p: p["updated"], reverse=True)

    exports = []
    jobs_dir = WORK / "jobs"
    for folder in jobs_dir.iterdir():
        if not folder.is_dir() or not HEX32.fullmatch(folder.name):
            continue
        output = next((p for p in folder.glob("output.*") if p.is_file()), None)
        if not output:
            continue
        stat = output.stat()
        exports.append({
            "id": folder.name,
            "name": output.name,
            "url": f"/api/library/exports/{folder.name}/preview",
            "bytes": stat.st_size,
            "updated": stat.st_mtime,
        })
    exports.sort(key=lambda item: item["updated"], reverse=True)
    return {"projects": projects, "exports": exports}


@app.get("/api/room/{rid}/preview")
def room_preview(rid: str):
    data = load_room(rid)
    visual = next((a for a in data.get("assets", []) if a.get("kind") in ("image", "video")), None)
    if not visual:
        raise HTTPException(404, "This project has no visual preview.")
    src = upload_path(visual.get("id", ""))
    if visual.get("kind") == "image":
        return FileResponse(src)
    preview = room_dir(rid) / "preview.jpg"
    if not preview.exists():
        result = subprocess.run(
            [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-ss", "1", "-i", str(src),
             "-frames:v", "1", "-vf", "scale=480:270:force_original_aspect_ratio=decrease",
             "-q:v", "5", str(preview)], capture_output=True, text=True, timeout=20,
        )
        if result.returncode or not preview.exists():
            raise HTTPException(404, "Could not create a project preview.")
    return FileResponse(preview, media_type="image/jpeg")


@app.delete("/api/room/{rid}")
def delete_room(rid: str):
    folder = room_dir(rid)
    if not (folder / "project.json").exists():
        raise HTTPException(404, "Room not found.")
    shutil.rmtree(folder)
    return {"deleted": True}


@app.get("/api/library/exports/{job_id}/preview")
def library_export_preview(job_id: str):
    if not HEX32.fullmatch(job_id):
        raise HTTPException(400, "Bad export id")
    folder = WORK / "jobs" / job_id
    output = next((p for p in folder.glob("output.*") if p.is_file()), None) if folder.is_dir() else None
    if not output:
        raise HTTPException(404, "Export not found.")
    return FileResponse(output)


@app.delete("/api/library/exports/{job_id}")
def delete_library_export(job_id: str):
    if not HEX32.fullmatch(job_id):
        raise HTTPException(400, "Bad export id")
    folder = WORK / "jobs" / job_id
    if not folder.is_dir():
        raise HTTPException(404, "Export not found.")
    shutil.rmtree(folder)
    JOBS.pop(job_id, None)
    return {"deleted": True}


@app.get("/api/room/{rid}")
def get_room(rid: str):
    return load_room(rid)


@app.put("/api/room/{rid}")
def save_room(rid: str, data: RoomSave):
    rid = rid.strip().lower()
    with room_lock(rid):
        current = load_room(rid)
        if data.rev != current.get("rev", 0):
            raise HTTPException(409, detail={"conflict": True, "rev": current.get("rev", 0), "project": current})
        project = dict(data.project or {})
        for key, fallback in fresh_project().items():
            project.setdefault(key, fallback)
        project["id"] = rid
        project["rev"] = current.get("rev", 0) + 1
        project["created"] = current.get("created", project.get("created", time.time()))
        project["updated"] = time.time()
        if len(json.dumps(project, ensure_ascii=False)) > 25 * 1024 * 1024:
            raise HTTPException(413, "Room project is too large.")
        write_room(rid, project)
    return {"rev": project["rev"], "saved": True}


@app.get("/api/room/{rid}/wait")
async def wait_room(rid: str, rev: int = 0, timeout: float = 20):
    """Long-poll: returns as soon as the room is saved with a newer revision."""
    rid = rid.strip().lower()
    deadline = time.monotonic() + max(1.0, min(30.0, timeout))
    while True:
        current_rev = load_room(rid).get("rev", 0)
        if current_rev > rev:
            return {"rev": current_rev, "changed": True}
        if time.monotonic() >= deadline:
            return {"rev": current_rev, "changed": False}
        await asyncio.sleep(0.4)


@app.get("/api/video/{vid}")
@app.get("/api/asset/{vid}")
def asset_file(vid: str):
    return FileResponse(upload_path(vid))


@app.post("/api/export")
async def export(request: Request):
    data = await request.json()
    job_id = uuid.uuid4().hex
    JOBS[job_id] = {"status": "running", "progress": 0.0}
    if "clips" in data:
        proj = TimelineProject(**data)
        ext = "webm" if proj.format == "webm" else "mp4"
        builder = lambda dst, jobdir: build_timeline_cmd(proj, dst, jobdir)
        name = "timeline"
    else:
        s = Settings(**data)
        src = upload_path(s.id)
        meta = probe(src)
        ext = "webm" if s.format == "webm" else "mp4"
        builder = lambda dst, jobdir: build_cmd(s, meta, src, dst, jobdir)
        name = "video"
    threading.Thread(target=run_job, args=(job_id, builder, ext, name), daemon=True).start()
    return {"job": job_id}


@app.get("/api/job/{job_id}")
def job(job_id: str):
    j = JOBS.get(job_id)
    if not j:
        raise HTTPException(404, "Unknown job")
    return {k: j[k] for k in ("status", "progress", "error", "mode") if k in j}


@app.get("/api/download/{job_id}")
def download(job_id: str):
    j = JOBS.get(job_id)
    if not j or j.get("status") != "done":
        raise HTTPException(404, "Not ready")
    return FileResponse(j["file"], filename=j["filename"])


app.mount("/", StaticFiles(directory=BASE / "static", html=True), name="static")
