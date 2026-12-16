# Copyright (c) 2026 darpanadhikari.com.np
# MIT License — see the LICENSE file.
"""Cutroom local server: FastAPI + FFmpeg. Run with run.bat (Windows) or run.sh (Mac/Linux)."""
import asyncio, json, os, re, secrets, shutil, subprocess, threading, time, uuid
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
    text_box: bool = True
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
    text_box: bool = True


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


def find_font() -> Optional[str]:
    for p in ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
              "/Library/Fonts/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf"]:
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


def drawtext_filter(text: str, text_file: Path, W: int, H: int, size_pct: float, color: str,
                    x_pct: float, y_pct: float, box: bool, enable: Optional[str] = None,
                    alpha_expr: Optional[str] = None) -> str:
    """Write text file and build a safe FFmpeg drawtext filter string."""
    text_file.write_text(text.strip(), encoding="utf-8")
    fs = max(8, int(H * size_pct / 100))
    dt = (f"drawtext=textfile={text_file.name}:fontcolor=0x{color.lstrip('#')[:6]}:fontsize={fs}"
          f":x={W * x_pct / 100:.1f}-text_w/2:y={H * y_pct / 100:.1f}-text_h/2")
    if box:
        dt += f":box=1:boxcolor=black@0.55:boxborderw={max(4, fs // 4)}"
    font = find_font()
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
    if s.text.strip():
        vf.append(drawtext_filter(s.text, jobdir / "text.txt", W, H, s.text_size, s.text_color, s.text_x, s.text_y, s.text_box))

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
            v_step += 1
            v_next = f"v{v_step}"
            alpha_expr = None
            if d_in > 0 or d_out > 0:
                in_part = f"if(lt(t-{at:.3f},{d_in:.3f}),(t-{at:.3f})/{d_in:.3f}," if d_in > 0 else ""
                out_part = f"if(gt(t-{at:.3f},{dur - d_out:.3f}),({end_t:.3f}-t)/{d_out:.3f},1)" if d_out > 0 else "1"
                alpha_expr = (in_part + out_part + (")" if d_in > 0 else ""))
            dt = drawtext_filter(c.text, jobdir / f"text_{r['idx']}.txt", W, H, c.text_size, c.text_color,
                                 c.text_x, c.text_y, c.text_box, enable=f"between(t,{at:.3f},{end_t:.3f})",
                                 alpha_expr=alpha_expr)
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
