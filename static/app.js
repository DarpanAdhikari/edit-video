// Copyright (c) 2026 darpanadhikari.com.np
// MIT License — see the LICENSE file.
const $ = id => document.getElementById(id);

const DEFAULT_FRAME_RATE = Object.freeze({ num: 30, den: 1 });
function normalizeFrameRate(rate) {
  let num = Math.trunc(Number(rate?.num)), den = Math.trunc(Number(rate?.den));
  if (!Number.isFinite(num) || !Number.isFinite(den) || num <= 0 || den <= 0) return { ...DEFAULT_FRAME_RATE };
  let a = num, b = den;
  while (b) [a, b] = [b, a % b];
  num /= a; den /= a;
  if (num / den > 240) return { ...DEFAULT_FRAME_RATE };
  return { num, den };
}
function secondsToFrames(seconds, rate = DEFAULT_FRAME_RATE) {
  const r = normalizeFrameRate(rate), value = Number(seconds) * r.num / r.den;
  return Math.sign(value) * Math.floor(Math.abs(value) + 0.5);
}
function framesToSeconds(frame, rate = DEFAULT_FRAME_RATE) {
  const r = normalizeFrameRate(rate);
  return Math.trunc(frame) * r.den / r.num;
}
function snapTimeToFrame(seconds, rate = DEFAULT_FRAME_RATE) {
  return framesToSeconds(secondsToFrames(seconds, rate), rate);
}

const SL = {
  box: [
    ['bx', 'Left (X)', -50, 100, 0, '%', 0.5],
    ['by', 'Top (Y)', -50, 100, 0, '%', 0.5],
    ['bw', 'Width', 5, 200, 100, '%', 0.5],
    ['bh', 'Height', 5, 200, 100, '%', 0.5],
    ['op', 'Opacity', 0, 100, 100, '%', 1]
  ],
  crop: [
    ['cx', 'Left', 0, 90, 0, '%', 0.5],
    ['cy', 'Top', 0, 90, 0, '%', 0.5],
    ['cw', 'Width', 10, 100, 100, '%', 0.5],
    ['ch', 'Height', 10, 100, 100, '%', 0.5],
    ['zoom', 'Zoom', 100, 300, 100, '%', 1]
  ],
  snd: [
    ['speed', 'Speed', 25, 400, 100, '×', 25],
    ['vol', 'Volume', 0, 200, 100, '%', 1]
  ],
  col: [
    ['br', 'Brightness', 0, 200, 100, '%', 1],
    ['co', 'Contrast', 0, 200, 100, '%', 1],
    ['sa', 'Saturation', 0, 300, 100, '%', 1],
    ['hu', 'Hue shift', 0, 360, 0, '°', 1],
    ['bl', 'Blur', 0, 20, 0, 'px', 1],
    ['vig', 'Vignette', 0, 100, 0, '%', 1],
    ['grn', 'Film grain', 0, 100, 0, '%', 1],
    ['shp', 'Sharpen', 0, 100, 0, '%', 1],
    ['pix', 'Pixelate', 0, 100, 0, '%', 1],
    ['fade', 'Fade in/out', 0, 30, 0, 's', 1]
  ],
  txt: [
    ['tsz', 'Size', 2, 20, 6, '%', 0.5],
    ['tpx', 'Horizontal', 0, 100, 50, '%', 0.5],
    ['tpy', 'Vertical', 0, 100, 85, '%', 0.5],
    ['twd', 'Box width', 10, 100, 70, '%', 0.5],
    ['tht', 'Box height', 4, 60, 14, '%', 0.5],
    ['tbo', 'Box opacity', 0, 100, 55, '%', 1]
  ]
};

const TEXT_SHAPES = ['none', 'rect', 'rounded', 'pill', 'outline', 'shadow', 'bubble', 'banner', 'underline'];
const TEXT_SHAPE_LABELS = {
  none: 'None', rect: 'Rectangle', rounded: 'Rounded', pill: 'Pill', outline: 'Outline',
  shadow: 'Shadow', bubble: 'Speech', banner: 'Banner', underline: 'Underline'
};
const SHAPE_ICONS = {
  none: '<svg viewBox="0 0 44 24" fill="none"><rect x="4" y="4" width="36" height="16" rx="4" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2.6 2.4" opacity=".5"/><path d="M13 10h18M16 15h12" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>',
  rect: '<svg viewBox="0 0 44 24"><rect x="4" y="4" width="36" height="16" fill="currentColor" opacity=".42"/><path d="M13 10h18M16 15h12" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>',
  rounded: '<svg viewBox="0 0 44 24"><rect x="4" y="4" width="36" height="16" rx="5" fill="currentColor" opacity=".42"/><path d="M13 10h18M16 15h12" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>',
  pill: '<svg viewBox="0 0 44 24"><rect x="3" y="5" width="38" height="14" rx="7" fill="currentColor" opacity=".42"/><path d="M14 12h16" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>',
  outline: '<svg viewBox="0 0 44 24"><rect x="4" y="4" width="36" height="16" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13 10h18M16 15h12" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>',
  shadow: '<svg viewBox="0 0 44 24"><rect x="8" y="9" width="32" height="11" rx="5" fill="rgba(0,0,0,.55)"/><rect x="5" y="4" width="32" height="13" rx="5" fill="currentColor" opacity=".55"/><path d="M14 9h15M17 13h9" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" opacity=".85"/></svg>',
  bubble: '<svg viewBox="0 0 44 24"><path d="M9 3h26a4 4 0 014 4v7a4 4 0 01-4 4h-8l-6 4v-4h-9a4 4 0 01-4-4V7a4 4 0 014-4z" fill="currentColor" opacity=".42"/><path d="M14 9h16M17 13h10" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" opacity=".85"/></svg>',
  banner: '<svg viewBox="0 0 44 24"><path d="M3 4h38l-3 8 3 8H3l3-8z" fill="currentColor" opacity=".42"/><path d="M14 10h16M17 14h10" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round" opacity=".85"/></svg>',
  underline: '<svg viewBox="0 0 44 24"><path d="M13 9h18M16 13h12" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" opacity=".85"/><rect x="7" y="18" width="30" height="2.8" rx="1.4" fill="currentColor"/></svg>'
};
const CAPTION_PRESETS = {
  classic: { shape: 'rounded', text_size: 4.5, text_color: '#ffffff', text_x: 50, text_y: 87, box_w: 72, box_h: 14, box_color: '#000000', box_opacity: 55, animation: 'none' },
  clean: { shape: 'none', text_size: 4.5, text_color: '#ffffff', text_x: 50, text_y: 88, box_w: 72, box_h: 14, box_color: '#000000', box_opacity: 0, animation: 'none' },
  bold: { shape: 'pill', text_size: 5.5, text_color: '#ffffff', text_x: 50, text_y: 85, box_w: 64, box_h: 13, box_color: '#ff8a00', box_opacity: 95, animation: 'zoomin' },
  compact: { shape: 'pill', text_size: 3.8, text_color: '#ffffff', text_x: 50, text_y: 91, box_w: 46, box_h: 9, box_color: '#000000', box_opacity: 70, animation: 'fade' },
  top: { shape: 'banner', text_size: 4.8, text_color: '#ffffff', text_x: 50, text_y: 12, box_w: 66, box_h: 13, box_color: '#b3261e', box_opacity: 90, animation: 'slideup' },
  karaoke: { shape: 'bubble', text_size: 5.2, text_color: '#ffe45c', text_x: 50, text_y: 84, box_w: 68, box_h: 14, box_color: '#3b1d8f', box_opacity: 88, animation: 'zoomin' }
};
const DEFAULT_CAPTION_STYLE = Object.freeze({ preset: 'classic', ...CAPTION_PRESETS.classic });

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function normalizeHexColor(value, fallback = '#000000') {
  return /^#[0-9a-fA-F]{6}$/.test(value || '') ? value : fallback;
}

function hexToRgba(hex, alpha) {
  const safe = normalizeHexColor(hex).slice(1);
  const r = parseInt(safe.slice(0, 2), 16), g = parseInt(safe.slice(2, 4), 16), b = parseInt(safe.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function normalizeCaptionStyle(style) {
  const src = style && typeof style === 'object' ? style : {};
  const shape = TEXT_SHAPES.includes(src.shape) ? src.shape : (src.text_box === false ? 'none' : DEFAULT_CAPTION_STYLE.shape);
  const animations = ['none', 'fade', 'zoomin', 'slideup', 'wipedown'];
  return {
    preset: src.preset === 'custom' || CAPTION_PRESETS[src.preset] ? src.preset : (Object.keys(src).length ? 'custom' : DEFAULT_CAPTION_STYLE.preset),
    shape,
    text_size: clampNumber(src.text_size, 1, 30, DEFAULT_CAPTION_STYLE.text_size),
    text_color: normalizeHexColor(src.text_color, DEFAULT_CAPTION_STYLE.text_color),
    text_x: clampNumber(src.text_x, 0, 100, DEFAULT_CAPTION_STYLE.text_x),
    text_y: clampNumber(src.text_y, 0, 100, DEFAULT_CAPTION_STYLE.text_y),
    box_w: clampNumber(src.box_w, 5, 100, DEFAULT_CAPTION_STYLE.box_w),
    box_h: clampNumber(src.box_h, 4, 100, DEFAULT_CAPTION_STYLE.box_h),
    box_color: normalizeHexColor(src.box_color, DEFAULT_CAPTION_STYLE.box_color),
    box_opacity: clampNumber(src.box_opacity, 0, 100, DEFAULT_CAPTION_STYLE.box_opacity),
    animation: animations.includes(src.animation) ? src.animation : DEFAULT_CAPTION_STYLE.animation
  };
}

function normalizeTextClip(c) {
  if (!c || c.kind !== 'text') return c;
  if (!TEXT_SHAPES.includes(c.text_shape)) c.text_shape = c.text_box === false ? 'none' : 'rounded';
  c.text_w = clampNumber(c.text_w, 5, 100, 70);
  c.text_h = clampNumber(c.text_h, 4, 100, 14);
  c.text_bg = normalizeHexColor(c.text_bg, '#000000');
  c.text_bg_opacity = clampNumber(c.text_bg_opacity, 0, 100, 55);
  c.text_x = clampNumber(c.text_x, -100, 200, 50);
  c.text_y = clampNumber(c.text_y, -100, 200, 85);
  c.text_box = c.text_shape !== 'none';
  return c;
}

function shapeRadiusPx(shape, fontPx, boxW, boxH) {
  const limit = Math.min(boxW / 2, boxH / 2);
  if (shape === 'rounded') return Math.min(boxH * 0.28, fontPx * 0.45, limit);
  if (shape === 'outline') return Math.min(boxH * 0.24, fontPx * 0.38, limit);
  if (shape === 'shadow') return Math.min(boxH * 0.28, fontPx * 0.45, limit);
  if (shape === 'bubble') return Math.min(boxH * 0.32, fontPx * 0.5, limit);
  return 0;
}

function applyCaptionShapeVars(el, shape, color, opacity, fontPx, boxW, boxH) {
  const alpha = Math.max(0, Math.min(1, opacity / 100));
  el.style.setProperty('--cap-font', fontPx + 'px');
  el.style.setProperty('--cap-bg', hexToRgba(color, alpha));
  el.style.setProperty('--cap-shadow-bg', hexToRgba(color, alpha * 0.35));
  el.style.setProperty('--cap-radius', shapeRadiusPx(shape, fontPx, boxW, boxH) + 'px');
  el.style.setProperty('--cap-border', Math.max(1.5, fontPx * 0.07) + 'px');
}

const TRACK_HDR_W = 120;
const ROOM_FROM_URL = new URLSearchParams(location.search).get('room');

function newClipId() {
  P.nextClipId++;
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function newTrackId() {
  return 100000 + Math.floor(Math.random() * 899999000);
}

const P = {
  frameRate: { ...DEFAULT_FRAME_RATE },
  assets: [],
  tracks: [
    { id: 1, name: 'Track 1 (Base)', muted: false, hidden: false },
    { id: 2, name: 'Track 2 (Overlay)', muted: false, hidden: false }
  ],
  nextTrackId: 3,
  nextClipId: 1,
  clips: [],
  selId: null,
  playhead: 0,
  playing: false,
  pxPerSec: 60,
  cropMode: false,
  frameResizeMode: false,
  frameViewScale: null,
  snap: true,
  activeDrawer: 'media',
  activeTab: 'transform',
  motionEditId: null,
  captionStyle: normalizeCaptionStyle(),
  room: ROOM_FROM_URL ? ROOM_FROM_URL.toLowerCase() : null,
  rev: 0
};

const undoStack = [];
const redoStack = [];
const mediaPool = new Map();
let rafId = null;
let lastTick = 0;

// --- Shared room sync state ---
let roomReady = false;
let roomSyncStarted = false;
let lastSyncedProject = null;   // project as of P.rev on the server
let lastSyncedJson = null;
let saveTimer = null;
let saving = false;
let saveQueued = false;
let remotePending = null;
let busyMouse = false;

// Build inspector sliders
for (const g in SL) {
  for (const [id, lbl, mn, mx, df, u, st] of SL[g]) {
    const el = document.createElement('label');
    el.innerHTML = `${lbl} <b id="${id}v"></b><input type="range" id="${id}" min="${mn}" max="${mx}" value="${df}" step="${st || 1}">`;
    $('g-' + g).append(el);
  }
}

// Build mirrored Stylized FX sliders inside Effects drawer
const FX_DRAWER_SL = [
  ['dfx_vig', 'vignette', 'Vignette'],
  ['dfx_grn', 'grain', 'Film grain'],
  ['dfx_shp', 'sharpen', 'Sharpen'],
  ['dfx_pix', 'pixelate', 'Pixelate']
];
for (const [id, key, lbl] of FX_DRAWER_SL) {
  const el = document.createElement('label');
  el.innerHTML = `${lbl} <b id="${id}v">0%</b><input type="range" id="${id}" min="0" max="100" value="0" step="1">`;
  $('g-fx-drawer').appendChild(el);
  const inp = el.querySelector('input');
  let undoBefore = null;
  inp.addEventListener('mousedown', () => { undoBefore = snapshot(); });
  inp.addEventListener('input', () => {
    const c = getClip(P.selId);
    if (!c) return;
    c[key] = +inp.value;
    syncInspector();
    updateLayerGeometry(c);
  });
  inp.addEventListener('change', () => { pushUndo(undoBefore); undoBefore = null; });
}

const fmtVal = (x, u) => u === '×' ? (x / 100).toFixed(2).replace(/\.?0+$/, '') + '×'
  : u === 's' ? (x / 10).toFixed(1) + 's'
  : (Number.isInteger(+x) ? x : (+x).toFixed(1)) + u;

const msg = t => $('msg').textContent = t;
const getAsset = id => P.assets.find(a => a.id === id);
const getClip = id => P.clips.find(c => c.id === id);
const getTrack = id => P.tracks.find(t => t.id === id);

function sourceFrameRate(c) {
  const asset = c?.assetId ? getAsset(c.assetId) : null;
  return normalizeFrameRate(asset?.frame_rate || P.frameRate);
}
function snapProjectTime(t) { return Math.max(0, snapTimeToFrame(t, P.frameRate)); }
function snapSourceTime(c, t) { return Math.max(0, snapTimeToFrame(t, sourceFrameRate(c))); }
function frameDuration(rate = P.frameRate) { const r = normalizeFrameRate(rate); return r.den / r.num; }
function formatFrameTimecode(seconds) {
  const rate = normalizeFrameRate(P.frameRate);
  const frame = Math.max(0, secondsToFrames(seconds, rate));
  const nominal = Math.round(rate.num / rate.den);
  const drop = rate.num === 30000 && rate.den === 1001 ? 2 : rate.num === 60000 && rate.den === 1001 ? 4 : 0;
  let tcFrame = frame;
  if (drop) {
    const framesPer10Minutes = nominal * 600 - drop * 9;
    const framesPerMinute = nominal * 60 - drop;
    const tens = Math.floor(frame / framesPer10Minutes);
    const remainder = frame % framesPer10Minutes;
    tcFrame += drop * 9 * tens + drop * Math.min(9, Math.floor(remainder / framesPerMinute));
  }
  const ff = tcFrame % nominal;
  const totalSeconds = Math.floor(tcFrame / nominal);
  const ss = totalSeconds % 60, mm = Math.floor(totalSeconds / 60) % 60, hh = Math.floor(totalSeconds / 3600);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}${drop ? ';' : ':'}${String(ff).padStart(2, '0')}`;
}

function snapshot() {
  return JSON.stringify({
    frameRate: P.frameRate,
    tracks: P.tracks,
    clips: P.clips,
    selId: P.selId,
    nextTrackId: P.nextTrackId,
    nextClipId: P.nextClipId,
    captionStyle: P.captionStyle
  });
}

function pushUndo(prevSnap) {
  if (!prevSnap || prevSnap === snapshot()) return;
  undoStack.push(prevSnap);
  if (undoStack.length > 50) undoStack.shift();
  redoStack.length = 0;
  updateHistoryButtons();
  scheduleSave();
}

function restoreSnap(str) {
  const s = JSON.parse(str);
  P.frameRate = normalizeFrameRate(s.frameRate || P.frameRate);
  $('frameRate').value = `${P.frameRate.num}/${P.frameRate.den}`;
  P.tracks = s.tracks;
  P.clips = s.clips;
  P.selId = s.selId;
  P.nextTrackId = s.nextTrackId;
  P.nextClipId = s.nextClipId;
  P.captionStyle = normalizeCaptionStyle(s.captionStyle);
  syncCaptionPanel();
  P.cropMode = false;
  P.frameResizeMode = false;
  P.frameViewScale = null;
  renderAll();
  scheduleSave();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(snapshot());
  restoreSnap(undoStack.pop());
  updateHistoryButtons();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(snapshot());
  restoreSnap(redoStack.pop());
  updateHistoryButtons();
}

function updateHistoryButtons() {
  $('undoBtn').disabled = undoStack.length === 0;
  $('redoBtn').disabled = redoStack.length === 0;
}

$('undoBtn').onclick = undo;
$('redoBtn').onclick = redo;

$('frameRate').addEventListener('change', () => {
  const previous = snapshot();
  const [num, den] = $('frameRate').value.split('/').map(Number);
  P.frameRate = normalizeFrameRate({ num, den });
  $('frameRate').value = `${P.frameRate.num}/${P.frameRate.den}`;
  P.playhead = snapProjectTime(P.playhead);
  for (const c of P.clips) {
    c.at = snapProjectTime(c.at);
    if (c.kind === 'image' || c.kind === 'text') c.duration = Math.max(frameDuration(), snapProjectTime(c.duration));
  }
  pushUndo(previous);
  renderAll();
});

function clipDur(c) {
  const minDuration = frameDuration(P.frameRate);
  if (c.kind === 'image' || c.kind === 'text') return Math.max(minDuration, c.duration);
  return Math.max(minDuration, ((c.out_time ?? 5) - c.in_time) / Math.max(0.25, c.speed));
}

function totalDur() {
  if (!P.clips.length) return 0;
  return Math.max(0.1, ...P.clips.map(c => c.at + clipDur(c)));
}

function makeClip(opts) {
  const clip = {
    id: newClipId(),
    assetId: null,
    kind: 'video',
    name: 'Clip',
    trackId: 1,
    at: 0,
    in_time: 0,
    out_time: 5,
    duration: 5,
    x: 0, y: 0, w: 100, h: 100,
    fit: 'contain',
    opacity: 100,
    crop_x: 0, crop_y: 0, crop_w: 100, crop_h: 100, zoom: 100,
    rotate: 0, flip_h: false, flip_v: false,
    brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0, fade: 0,
    fx_preset: 'none', vignette: 0, grain: 0, sharpen: 0, pixelate: 0, motion: 'none',
    trans_in: 'none', trans_in_dur: 0.6, trans_out: 'none', trans_out_dur: 0.6,
    custom_motion: null,
    speed: 1, volume: 100, mute: false,
    text: 'Title text', text_size: 6, text_color: '#ffffff', text_x: 50, text_y: 85,
    text_w: 70, text_h: 14, text_box: true, text_shape: 'rounded', text_bg: '#000000', text_bg_opacity: 55,
    ...opts
  };
  if (clip.custom_motion) clip.custom_motion = JSON.parse(JSON.stringify(clip.custom_motion));
  if (clip.kind === 'text') normalizeTextClip(clip);
  return clip;
}

function trackEnd(trackId) {
  const inTrack = P.clips.filter(c => c.trackId === trackId);
  return inTrack.length ? Math.max(...inTrack.map(c => c.at + clipDur(c))) : 0;
}

function addAssetClip(asset, mode) {
  const prev = snapshot();
  let trackId = P.tracks[0].id;
  let at = 0, x = 0, y = 0, w = 100, h = 100;
  if (mode === 'overlay' && asset.kind !== 'audio') {
    if (P.tracks.length < 2) addTrack(false);
    trackId = P.tracks[P.tracks.length - 1].id;
    at = P.playhead;
    w = 36; h = 36; x = 60; y = 60;
  } else if (asset.kind === 'audio') {
    if (P.tracks.length < 2) addTrack(false);
    trackId = P.tracks[P.tracks.length - 1].id;
    at = trackEnd(trackId);
  } else {
    at = trackEnd(trackId);
  }
  const c = makeClip({
    assetId: asset.id,
    kind: asset.kind,
    name: asset.name,
    trackId,
    at,
    in_time: 0,
    out_time: asset.duration || 5,
    duration: asset.kind === 'image' ? 5 : (asset.duration || 5),
    x, y, w, h
  });
  P.clips.push(c);
  pushUndo(prev);
  selectClip(c.id);
  renderAll();
}

function addTextClip(preset = 'lower', target = null) {
  const prev = snapshot();
  if (P.tracks.length < 2) addTrack(false);
  const trackId = target?.trackId ?? P.tracks[P.tracks.length - 1].id;
  const presets = {
    title: { text: 'Main Title', text_size: 9, text_x: 50, text_y: 48, text_shape: 'none', text_box: false, text_w: 76, text_h: 18, text_bg_opacity: 55 },
    lower: { text: 'Lower Third Caption', text_size: 5.5, text_x: 50, text_y: 85, text_shape: 'rounded', text_box: true, text_w: 66, text_h: 13, text_bg: '#000000', text_bg_opacity: 55 },
    tag: { text: '@cutroom', text_size: 4, text_x: 14, text_y: 10, text_shape: 'pill', text_box: true, text_w: 30, text_h: 9, text_bg: '#000000', text_bg_opacity: 55 },
    plain: { text: 'Subtitle line', text_size: 5, text_x: 50, text_y: 88, text_shape: 'none', text_box: false, text_w: 72, text_h: 14, text_bg_opacity: 55 }
  };
  const cfg = presets[preset] || presets.lower;
  const c = makeClip({
    kind: 'text',
    name: 'Text overlay',
    trackId,
    at: target?.at ?? P.playhead,
    duration: 4,
    ...cfg
  });
  P.clips.push(c);
  P.activeTab = 'text';
  pushUndo(prev);
  selectClip(c.id);
  renderAll();
}

function parseSrtTime(value) {
  const m = value.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return NaN;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

function parseSrt(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r/g, '').trim().split(/\n\s*\n/).map(block => {
    const lines = block.split('\n');
    const timeIndex = lines.findIndex(line => line.includes('-->'));
    if (timeIndex < 0) return null;
    const [startRaw, endRaw] = lines[timeIndex].split('-->');
    const start = parseSrtTime(startRaw), end = parseSrtTime(endRaw.trim().split(/\s+/)[0]);
    const text = lines.slice(timeIndex + 1).join('\n').replace(/<[^>]*>/g, '').trim();
    return Number.isFinite(start) && Number.isFinite(end) && end > start && text ? { start, end, text } : null;
  }).filter(Boolean);
}

function isCaptionClip(c) {
  return c?.kind === 'text' && (c.caption === true || /^Caption\b/.test(c.name || ''));
}

function applyCaptionStyleToClip(c, style) {
  c.text_size = style.text_size;
  c.text_color = style.text_color;
  c.text_x = style.text_x;
  c.text_y = style.text_y;
  c.text_w = style.box_w;
  c.text_h = style.box_h;
  c.text_bg = style.box_color;
  c.text_bg_opacity = style.box_opacity;
  c.text_shape = style.shape;
  c.text_box = style.shape !== 'none';
  if (style.animation && style.animation !== 'none') {
    c.trans_in = style.animation;
    c.trans_out = style.animation;
    c.trans_in_dur = 0.22;
    c.trans_out_dur = 0.18;
  } else {
    c.trans_in = 'none';
    c.trans_out = 'none';
  }
}

function captionClips() {
  return P.clips.filter(isCaptionClip);
}

function captionStyleFromClip(c) {
  normalizeTextClip(c);
  const animations = ['none', 'fade', 'zoomin', 'slideup', 'wipedown'];
  const anim = animations.includes(c.trans_in) ? c.trans_in : 'none';
  return normalizeCaptionStyle({
    preset: 'custom',
    shape: c.text_shape,
    text_size: c.text_size,
    text_color: c.text_color,
    text_x: c.text_x,
    text_y: c.text_y,
    box_w: c.text_w,
    box_h: c.text_h,
    box_color: c.text_bg,
    box_opacity: c.text_bg_opacity,
    animation: anim
  });
}

function updateCaptionCount() {
  const count = captionClips().length;
  const el = $('captionCount');
  if (el) el.textContent = `${count} caption${count === 1 ? '' : 's'}`;
  const note = $('captionApplyNote');
  if (note) {
    note.textContent = count
      ? `Changes update all ${count} caption${count === 1 ? '' : 's'} on the timeline, plus new imports. Select one caption to fine-tune only that box in the Text inspector.`
      : 'Changes are saved as the style for captions imported next. Import an SRT file to add captions.';
  }
}

function buildShapePickers() {
  if ($('captionShapePicker')?.childElementCount) return;
  const cards = TEXT_SHAPES.map(shape =>
    `<button type="button" class="shape-card" data-shape="${shape}" title="${TEXT_SHAPE_LABELS[shape]}">` +
    `<span class="shape-swatch">${SHAPE_ICONS[shape]}</span><span>${TEXT_SHAPE_LABELS[shape]}</span></button>`
  ).join('');
  const drawer = $('captionShapePicker');
  const insp = $('inspShapePicker');
  if (drawer) drawer.innerHTML = cards;
  if (insp) insp.innerHTML = cards;
}

function formatPct(value) {
  const n = Math.round((+value || 0) * 10) / 10;
  return `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
}

function syncCaptionPreview() {
  const s = P.captionStyle;
  const box = $('captionPreviewBox'), shapeEl = $('captionPreviewShape'), textEl = $('captionPreviewText');
  if (!box || !shapeEl || !textEl) return;
  const host = box.parentElement;
  const availW = host?.clientWidth || 220;
  const rawFont = Math.max(10, Math.min(18, s.text_size * 2.6));
  const boxW = Math.round(availW * Math.min(0.92, Math.max(0.3, s.box_w / 100 * 0.94)));
  const boxH = Math.max(22, Math.min(52, s.box_h * 2.7));
  const fitFont = Math.max(9, boxW * 0.76 / 8.2);
  const fontPx = Math.max(9, Math.min(rawFont, fitFont));
  box.style.width = boxW + 'px';
  box.style.height = boxH + 'px';
  shapeEl.className = `cap-shape shape-${s.shape}`;
  textEl.style.color = s.text_color;
  textEl.style.fontSize = fontPx + 'px';
  applyCaptionShapeVars(box, s.shape, s.box_color, s.box_opacity, fontPx, boxW, boxH);
}

function syncCaptionPanel() {
  P.captionStyle = normalizeCaptionStyle(P.captionStyle);
  const s = P.captionStyle;
  $('captionStyle').value = s.preset;
  document.querySelectorAll('#captionShapePicker .shape-card').forEach(b => b.classList.toggle('active', b.dataset.shape === s.shape));
  $('captionColor').value = s.text_color;
  $('captionBoxColor').value = s.box_color;
  $('captionSize').value = s.text_size;
  $('captionX').value = s.text_x;
  $('captionY').value = s.text_y;
  $('captionBoxW').value = s.box_w;
  $('captionBoxH').value = s.box_h;
  $('captionBoxOpacity').value = s.box_opacity;
  $('captionAnimation').value = s.animation;
  $('captionSizeVal').textContent = formatPct(s.text_size);
  $('captionXVal').textContent = formatPct(s.text_x);
  $('captionYVal').textContent = formatPct(s.text_y);
  $('captionBoxWVal').textContent = formatPct(s.box_w);
  $('captionBoxHVal').textContent = formatPct(s.box_h);
  $('captionBoxOpacityVal').textContent = formatPct(s.box_opacity);
  syncCaptionPreview();
  updateCaptionCount();
}

function readCaptionPanel() {
  const shape = document.querySelector('#captionShapePicker .shape-card.active')?.dataset.shape || P.captionStyle.shape;
  return normalizeCaptionStyle({
    preset: $('captionStyle').value,
    shape,
    text_size: +$('captionSize').value,
    text_color: $('captionColor').value,
    text_x: +$('captionX').value,
    text_y: +$('captionY').value,
    box_w: +$('captionBoxW').value,
    box_h: +$('captionBoxH').value,
    box_color: $('captionBoxColor').value,
    box_opacity: +$('captionBoxOpacity').value,
    animation: $('captionAnimation').value
  });
}

let captionStyleUndoSnap = null;
function beginCaptionStyleEdit() {
  if (!captionStyleUndoSnap) captionStyleUndoSnap = snapshot();
}
function commitCaptionStyleEdit() {
  if (!captionStyleUndoSnap) return;
  pushUndo(captionStyleUndoSnap);
  captionStyleUndoSnap = null;
}

function applyCaptionStyleToAllClips() {
  const style = P.captionStyle;
  const clips = captionClips();
  for (const c of clips) {
    applyCaptionStyleToClip(c, style);
    if (mediaPool.has(c.id)) updateLayerGeometry(c);
  }
  if (clips.length) {
    renderTimeline();
    updateStageAt(P.playhead);
  }
  const sel = getClip(P.selId);
  if (sel && sel.kind === 'text') syncInspector();
  updateCaptionCount();
  scheduleSave();
}

function updateCaptionStyleFromPanel(markCustom = true) {
  beginCaptionStyleEdit();
  const style = readCaptionPanel();
  if (markCustom) {
    style.preset = 'custom';
    $('captionStyle').value = 'custom';
  }
  P.captionStyle = style;
  applyCaptionStyleToAllClips();
  syncCaptionPreview();
}

function applyCaptionPanelValuesToAll(style, message) {
  beginCaptionStyleEdit();
  P.captionStyle = normalizeCaptionStyle(style);
  syncCaptionPanel();
  applyCaptionStyleToAllClips();
  commitCaptionStyleEdit();
  if (message) msg(message);
}

function initCaptionPanelBindings() {
  buildShapePickers();
  $('captionStyle').addEventListener('change', () => {
    const name = $('captionStyle').value;
    if (CAPTION_PRESETS[name]) {
      beginCaptionStyleEdit();
      const n = captionClips().length;
      P.captionStyle = normalizeCaptionStyle({ preset: name, ...CAPTION_PRESETS[name] });
      syncCaptionPanel();
      applyCaptionStyleToAllClips();
      commitCaptionStyleEdit();
      msg(n ? `Applied ${TEXT_SHAPE_LABELS[P.captionStyle.shape]} preset to ${n} caption${n === 1 ? '' : 's'}.` : 'Caption preset saved for next import.');
    } else {
      beginCaptionStyleEdit();
      P.captionStyle = { ...P.captionStyle, preset: 'custom' };
      commitCaptionStyleEdit();
    }
  });
  document.querySelectorAll('#captionShapePicker .shape-card').forEach(btn => {
    btn.addEventListener('click', () => {
      beginCaptionStyleEdit();
      document.querySelectorAll('#captionShapePicker .shape-card').forEach(b => b.classList.toggle('active', b === btn));
      const style = readCaptionPanel();
      style.preset = 'custom';
      $('captionStyle').value = 'custom';
      P.captionStyle = style;
      applyCaptionStyleToAllClips();
      syncCaptionPreview();
      commitCaptionStyleEdit();
      const n = captionClips().length;
      msg(`Caption shape: ${TEXT_SHAPE_LABELS[style.shape]}${n ? ` · updated ${n} caption${n === 1 ? '' : 's'}` : ''}.`);
    });
  });
  ['captionSize', 'captionX', 'captionY', 'captionBoxW', 'captionBoxH', 'captionBoxOpacity'].forEach(id => {
    const el = $(id);
    el.addEventListener('input', () => updateCaptionStyleFromPanel(true));
    el.addEventListener('change', commitCaptionStyleEdit);
  });
  ['captionColor', 'captionBoxColor'].forEach(id => {
    const el = $(id);
    el.addEventListener('input', () => updateCaptionStyleFromPanel(true));
    el.addEventListener('change', commitCaptionStyleEdit);
  });
  $('captionAnimation').addEventListener('change', () => {
    updateCaptionStyleFromPanel(true);
    commitCaptionStyleEdit();
  });
  syncCaptionPanel();
}

async function importSrt(file) {
  const cues = parseSrt(await file.text());
  if (!cues.length) { msg('No valid subtitle cues found in this SRT file.'); return; }
  const prev = snapshot();
  if (P.tracks.length < 2) addTrack(false);
  const trackId = P.tracks[P.tracks.length - 1].id;
  const style = normalizeCaptionStyle(P.captionStyle);
  cues.forEach((cue, i) => {
    const clip = makeClip({
      kind: 'text', name: `Caption ${i + 1}`, caption: true, trackId,
      at: snapProjectTime(cue.start),
      duration: Math.max(frameDuration(), snapProjectTime(cue.end - cue.start)),
      text: cue.text
    });
    applyCaptionStyleToClip(clip, style);
    P.clips.push(clip);
  });
  pushUndo(prev);
  P.selId = P.clips[P.clips.length - cues.length].id;
  renderAll();
  openDrawer('captions');
  syncInspector();
  msg(`Imported ${cues.length} captions from ${file.name}.`);
}

function addTrack(record = true) {
  const prev = record ? snapshot() : null;
  const id = newTrackId();
  P.tracks.push({ id, name: `Track ${P.tracks.length + 1} (Overlay)`, muted: false, hidden: false });
  if (record) { pushUndo(prev); renderTimeline(); }
}

function removeTrack(trackId) {
  if (P.tracks.length <= 1) return;
  const prev = snapshot();
  const removed = P.clips.filter(c => c.trackId === trackId).map(c => c.id);
  P.clips = P.clips.filter(c => c.trackId !== trackId);
  P.tracks = P.tracks.filter(t => t.id !== trackId);
  if (removed.includes(P.selId)) P.selId = P.clips[0]?.id || null;
  pushUndo(prev);
  renderAll();
}

function selectClip(id) {
  P.selId = id;
  if (P.motionEditId && P.motionEditId !== id) P.motionEditId = null;
  if (!id) P.cropMode = false;
  syncInspector();
  updateToolbarButtons();
  renderTimeline();
  renderStageLayers();
}

function updateToolbarButtons() {
  const c = getClip(P.selId);
  const hasClips = P.clips.length > 0;
  $('splitBtn').disabled = !c;
  $('dupBtn').disabled = !c;
  $('delBtn').disabled = !c;
  $('export').disabled = !hasClips;
  $('reset').disabled = !hasClips;
  $('playBtn').disabled = !hasClips;
  $('stepBackBtn').disabled = !hasClips;
  $('stepFwdBtn').disabled = !hasClips;
}

// Rail & Drawer
function openDrawer(name) {
  const drawer = $('drawer');
  P.activeDrawer = name;
  drawer.classList.remove('collapsed');
  document.querySelectorAll('.rail-btn').forEach(b => b.classList.toggle('active', b.dataset.drawer === name));
  document.querySelectorAll('.drawer-pane').forEach(p => p.hidden = p.dataset.pane !== name);
  setTimeout(renderStageLayers, 10);
  if (name === 'captions') setTimeout(syncCaptionPreview, 10);
}

function setDrawer(name) {
  const drawer = $('drawer');
  if (P.activeDrawer === name && !drawer.classList.contains('collapsed')) {
    drawer.classList.add('collapsed');
    document.querySelectorAll('.rail-btn').forEach(b => b.classList.remove('active'));
  } else {
    openDrawer(name);
  }
}

document.querySelectorAll('.rail-btn').forEach(btn => {
  btn.onclick = () => setDrawer(btn.dataset.drawer);
});

// Inspector Tabs
function setInspectorTab(tab) {
  P.activeTab = tab;
  document.querySelectorAll('#inspTabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-pane').forEach(p => p.hidden = p.dataset.tabPane !== tab);
}

document.querySelectorAll('#inspTabs .tab-btn').forEach(btn => {
  btn.onclick = () => setInspectorTab(btn.dataset.tab);
});

// Canvas sizing & visual output-frame resize
function canvasVisible() {
  return P.assets.length > 0 || P.clips.length > 0;
}

function evenPx(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 2;
  return Math.max(2, Math.round(n / 2) * 2);
}

function firstCanvasClip() {
  return [...P.clips]
    .filter(c => (c.kind === 'video' || c.kind === 'image') && !getTrack(c.trackId)?.hidden)
    .sort((a, b) => (+a.trackId || 0) - (+b.trackId || 0) || a.at - b.at)[0] || null;
}

// Mirrors the backend's "Original size" fallback: the first visible clip,
// after crop/zoom/rotation, capped so its longest side is 1920 px.
function originalCanvasSize() {
  const clip = firstCanvasClip();
  const asset = clip && getAsset(clip.assetId);
  const aw = Number(asset?.width) || 0;
  const ah = Number(asset?.height) || 0;
  if (aw > 0 && ah > 0) {
    const cx = Math.max(0, (clip.crop_x ?? 0) / 100);
    const cy = Math.max(0, (clip.crop_y ?? 0) / 100);
    const cw = Math.min(Math.max(0.05, (clip.crop_w ?? 100) / 100), 1 - cx);
    const ch = Math.min(Math.max(0.05, (clip.crop_h ?? 100) / 100), 1 - cy);
    const z = Math.max(1, (clip.zoom ?? 100) / 100);
    let pxW = aw * cw / z, pxH = ah * ch / z;
    if (Math.abs(clip.rotate || 0) % 180 !== 0) [pxW, pxH] = [pxH, pxW];
    const k = Math.min(1, 1920 / Math.max(pxW, pxH));
    return { w: evenPx(pxW * k), h: evenPx(pxH * k) };
  }
  return { w: 1920, h: 1080 };
}

function effectiveCanvasSize() {
  const w = Math.round(+$('width').value);
  const h = Math.round(+$('height').value);
  if (w > 0 && h > 0) return { w, h };
  return originalCanvasSize();
}

function gcdInt(a, b) {
  a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

function aspectLabel(w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const g = gcdInt(w, h), aw = w / g, ah = h / g;
  if (aw <= 50 && ah <= 50) return `${aw}:${ah}`;
  return w >= h ? `${(w / h).toFixed(2)}:1` : `1:${(h / w).toFixed(2)}`;
}

function layoutCanvas() {
  const stage = $('stageWrap');
  const canvas = $('canvas');
  const showCanvas = canvasVisible();
  $('drop').hidden = showCanvas;
  canvas.hidden = !showCanvas;
  if (!showCanvas) { syncFrameResizeUI(); return; }

  const maxW = Math.max(200, stage.clientWidth - 32);
  const maxH = Math.max(160, stage.clientHeight - 32);
  const size = effectiveCanvasSize();
  let w, h;
  if (P.frameViewScale > 0) {
    // Keep the size the user dragged, clamped to the available stage.
    w = size.w * P.frameViewScale;
    h = size.h * P.frameViewScale;
    const fit = Math.min(1, maxW / w, maxH / h);
    w *= fit; h *= fit;
  } else {
    const ar = size.w / Math.max(1, size.h);
    w = maxW; h = w / ar;
    if (h > maxH) { h = maxH; w = h * ar; }
  }
  canvas.style.width = Math.round(Math.max(8, w)) + 'px';
  canvas.style.height = Math.round(Math.max(8, h)) + 'px';
  canvas.style.background = $('bg').value;
  syncFrameResizeUI();
}

function updateFrameLabels(size = null) {
  const s = size || effectiveCanvasSize();
  const text = `${aspectLabel(s.w, s.h)} · ${s.w}×${s.h}`;
  const chipText = $('frameChipText');
  if (chipText) chipText.textContent = text;
  const badge = $('frameSizeBadge');
  if (badge) badge.textContent = text;
}

function positionFrameOverlay() {
  const ov = $('frameOverlay'), canvas = $('canvas'), stage = $('stageWrap');
  if (!ov || !canvas || !stage) return;
  if (!P.frameResizeMode || canvas.hidden) { ov.hidden = true; return; }
  const cr = canvas.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  ov.hidden = false;
  ov.style.left = (cr.left - sr.left) + 'px';
  ov.style.top = (cr.top - sr.top) + 'px';
  ov.style.width = Math.max(1, cr.width) + 'px';
  ov.style.height = Math.max(1, cr.height) + 'px';
}

function syncFrameResizeUI() {
  const show = canvasVisible();
  if (!show) P.frameResizeMode = false;
  const on = show && P.frameResizeMode;

  const chip = $('frameChip');
  if (chip) {
    chip.hidden = !show || on;
    chip.classList.toggle('active', on);
  }
  const btn = $('frameResizeBtn');
  if (btn) {
    btn.hidden = !show;
    btn.classList.toggle('active', on);
    btn.textContent = on ? 'Done resizing' : 'Resize frame';
  }
  const side = $('frameResizeBtnSide');
  if (side) {
    side.disabled = !show;
    side.classList.toggle('active', on);
    side.textContent = on ? 'Done resizing frame' : 'Resize frame visually';
  }
  const fit = $('fitFrameBtn');
  if (fit) fit.disabled = !show || !(P.frameViewScale > 0);
  const custom = document.querySelector('#ratioPills [data-ratio="custom"]');
  if (custom) custom.disabled = !show;

  updateFrameLabels();
  positionFrameOverlay();
  syncRatioPills();
}

function setFrameResizeMode(on) {
  on = !!on;
  if (on && !canvasVisible()) { msg('Import media first to resize the frame.'); return; }
  if (on === P.frameResizeMode) { syncFrameResizeUI(); return; }
  P.frameResizeMode = on;
  if (on) {
    P.cropMode = false;
    const c = getClip(P.selId);
    if (c) updateLayerGeometry(c);
    msg('Drag the frame edges or corners. Corner drags keep the ratio; hold Shift to free it.');
  } else {
    syncPresetSelect();
    msg('Frame resize finished.');
  }
  syncInspector();
  syncRatioPills();
  syncFrameResizeUI();
}

function syncPresetSelect() {
  const cur = `${Math.round(+$('width').value) || 0}x${Math.round(+$('height').value) || 0}`;
  const select = $('preset');
  select.value = [...select.options].some(o => o.value === cur) ? cur : 'custom';
}

const FRAME_MIN_DISPLAY = 64;
const FRAME_MAX_PX = 7680;

function beginFrameResize(e, handle) {
  if (!P.frameResizeMode || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();

  const canvas = $('canvas');
  const stage = $('stageWrap');
  const startRect = canvas.getBoundingClientRect();
  const startSize = effectiveCanvasSize();
  if (startRect.width < 1 || startRect.height < 1) return;

  const startX = e.clientX, startY = e.clientY;
  const startW = startRect.width, startH = startRect.height;
  const startPxW = startSize.w, startPxH = startSize.h;
  const stageW = Math.max(FRAME_MIN_DISPLAY, stage.clientWidth - 32);
  const stageH = Math.max(FRAME_MIN_DISPLAY, stage.clientHeight - 32);
  const maxPxW = Math.min(FRAME_MAX_PX, startPxW * stageW / startW);
  const maxPxH = Math.min(FRAME_MAX_PX, startPxH * stageH / startH);
  const minPxW = Math.max(2, startPxW * FRAME_MIN_DISPLAY / startW);
  const minPxH = Math.max(2, startPxH * FRAME_MIN_DISPLAY / startH);
  const corner = handle.length === 2;
  let moved = false;
  let lastW = startPxW, lastH = startPxH;

  const onMove = ev => {
    const dx = ev.clientX - startX, dy = ev.clientY - startY;
    let dw = 0, dh = 0;
    if (handle.includes('e')) dw = dx;
    if (handle.includes('w')) dw = -dx;
    if (handle.includes('s')) dh = dy;
    if (handle.includes('n')) dh = -dy;

    let w = startPxW + dw * startPxW / startW;
    let h = startPxH + dh * startPxH / startH;
    const lock = corner && !ev.shiftKey;
    if (lock) {
      const sx = w / startPxW, sy = h / startPxH;
      let s = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
      const minS = Math.max(minPxW / startPxW, minPxH / startPxH);
      const maxS = Math.min(maxPxW / startPxW, maxPxH / startPxH);
      s = Math.max(minS, Math.min(maxS, s));
      w = startPxW * s;
      h = startPxH * s;
    } else {
      w = Math.max(minPxW, Math.min(maxPxW, w));
      h = Math.max(minPxH, Math.min(maxPxH, h));
    }
    w = evenPx(w);
    h = evenPx(h);
    if (w === startPxW && h === startPxH && !moved) return;
    moved = true;
    lastW = w;
    lastH = h;

    const dispW = w / startPxW * startW;
    const dispH = h / startPxH * startH;
    canvas.style.width = Math.round(dispW) + 'px';
    canvas.style.height = Math.round(dispH) + 'px';
    canvas.style.transform = `translate(${(dispW - startW) / 2}px, ${(dispH - startH) / 2}px)`;
    for (const c of P.clips) {
      if (mediaPool.get(c.id)?.layerEl) updateLayerGeometry(c);
    }
    updateFrameLabels({ w, h });
    positionFrameOverlay();
    const ratioNote = lock ? ' · ratio locked' : corner ? ' · free ratio' : '';
    msg(`Frame ${w}×${h} · ${aspectLabel(w, h)}${ratioNote}`);
  };

  const onUp = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('blur', onUp);
    canvas.style.transform = '';
    if (!moved) { positionFrameOverlay(); return; }
    P.frameViewScale = startW / startPxW;
    $('width').value = lastW;
    $('height').value = lastH;
    syncPresetSelect();
    syncRatioPills();
    renderStageLayers();
    scheduleSave();
    msg(`Frame set to ${lastW}×${lastH} · ${aspectLabel(lastW, lastH)}`);
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  window.addEventListener('blur', onUp);
}

document.querySelectorAll('#frameOverlay .frame-handle').forEach(handle => {
  handle.addEventListener('mousedown', e => beginFrameResize(e, handle.dataset.frameHandle));
});
$('frameChip').onclick = () => setFrameResizeMode(true);
$('frameResizeBtn').onclick = () => setFrameResizeMode(!P.frameResizeMode);
$('frameResizeBtnSide').onclick = () => setFrameResizeMode(!P.frameResizeMode);
$('fitFrameBtn').onclick = () => {
  P.frameViewScale = null;
  renderStageLayers();
  msg('Preview fitted to stage.');
};

// Stage DOM & sync
function syncStageMediaPool() {
  const keep = new Set(P.clips.map(c => c.id));
  for (const [id, entry] of mediaPool.entries()) {
    if (!keep.has(id)) {
      if (entry.el && entry.el.pause) entry.el.pause();
      entry.el?.remove();
      entry.layerEl?.remove();
      mediaPool.delete(id);
    }
  }
  for (const c of P.clips) {
    if (mediaPool.has(c.id)) continue;
    const asset = c.assetId ? getAsset(c.assetId) : null;
    if (c.kind === 'audio') {
      const a = document.createElement('audio');
      a.src = asset.url;
      a.preload = 'auto';
      mediaPool.set(c.id, { el: a, layerEl: null, kind: 'audio' });
      continue;
    }
    const layer = document.createElement('div');
    layer.className = 'layer';
    layer.dataset.cid = c.id;
    let el = null, textEl = null, bgEl = null;
    if (c.kind === 'video') {
      layer.innerHTML = '<div class="layer-clip"><div class="layer-rot"><div class="layer-frame"></div></div><div class="layer-fx-vignette"></div><div class="layer-fx-grain"></div><div class="layer-fadeblack"></div></div>';
      el = document.createElement('video');
      el.src = asset.url;
      el.playsInline = true;
      el.preload = 'auto';
      el.onloadedmetadata = () => { updateLayerGeometry(c); updateStageAt(P.playhead, true); };
      el.onerror = () => msg('Browser cannot preview this codec, but export still works.');
      layer.querySelector('.layer-frame').appendChild(el);
    } else if (c.kind === 'image') {
      layer.innerHTML = '<div class="layer-clip"><div class="layer-rot"><div class="layer-frame"></div></div><div class="layer-fx-vignette"></div><div class="layer-fx-grain"></div><div class="layer-fadeblack"></div></div>';
      el = document.createElement('img');
      el.src = asset.url;
      el.draggable = false;
      el.onload = () => updateLayerGeometry(c);
      layer.querySelector('.layer-frame').appendChild(el);
    } else if (c.kind === 'text') {
      layer.classList.add('layer-text');
      normalizeTextClip(c);
      const box = document.createElement('div');
      box.className = 'caption-box';
      const bg = document.createElement('div');
      bg.className = 'cap-shape shape-none';
      const txt = document.createElement('div');
      txt.className = 'caption-text';
      box.append(bg, txt);
      layer.appendChild(box);
      el = box;
      textEl = txt;
      bgEl = bg;
    }
    attachStageLayerEvents(layer, c.id);
    mediaPool.set(c.id, { el, layerEl: layer, kind: c.kind, textEl, bgEl });
  }
}

function renderStageLayers() {
  layoutCanvas();
  syncStageMediaPool();
  const canvas = $('canvas');
  const trackOrder = new Map(P.tracks.map((t, i) => [t.id, i]));
  const ordered = [...P.clips].sort((a, b) => (trackOrder.get(a.trackId) ?? 0) - (trackOrder.get(b.trackId) ?? 0) || a.at - b.at);
  for (const c of ordered) {
    const entry = mediaPool.get(c.id);
    if (!entry || !entry.layerEl) continue;
    canvas.appendChild(entry.layerEl);
    updateLayerGeometry(c);
  }
  renderMotionPath();
  updateStageAt(P.playhead, true);
}

function renderMotionPath() {
  const canvas = $('canvas');
  canvas.querySelectorAll('.motion-point, .motion-path-line').forEach(el => el.remove());
  let c = getClip(P.motionEditId);
  if (P.motionEditId && !c?.custom_motion) { P.motionEditId = null; c = null; }
  canvas.classList.toggle('motion-editing', !!c);
  if (!c?.custom_motion?.points?.length) return;
  const points = c.custom_motion.points;
  if (points.length > 1) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'motion-path-line');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    line.setAttribute('points', points.map(p => `${p.x},${p.y}`).join(' '));
    svg.appendChild(line); canvas.appendChild(svg);
  }
  points.forEach((p, i) => {
    const dot = document.createElement('button');
    dot.type = 'button'; dot.className = 'motion-point'; dot.textContent = String(i + 1);
    dot.style.left = p.x + '%'; dot.style.top = p.y + '%';
    dot.title = `Point ${i + 1} · ${(+p.t).toFixed(2)}s`;
    dot.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation();
      const before = snapshot();
      const move = ev => {
        const r = canvas.getBoundingClientRect();
        p.x = Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100));
        p.y = Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100));
        dot.style.left = p.x + '%'; dot.style.top = p.y + '%';
        const line = canvas.querySelector('.motion-path-line polyline');
        if (line) line.setAttribute('points', points.map(q => `${q.x},${q.y}`).join(' '));
        updateStageAt(P.playhead); renderMotionPointList();
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); pushUndo(before); scheduleSave(); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up, { once: true });
    };
    canvas.appendChild(dot);
  });
}

function motionSpan(m) {
  const pts = m?.points || [];
  if (pts.length < 2) return Math.max(0.1, m?.duration || 0.1);
  return Math.max(0.1, pts[pts.length - 1].t - pts[0].t);
}

// Keep the overall travel time equal to the sum of the P-to-P segments.
function syncMotionSpan(c) {
  const m = c?.custom_motion;
  if (m?.points?.length >= 2) m.duration = motionSpan(m);
}

function renderMotionPointList() {
  const c = getClip(P.selId), host = $('motionPoints');
  host.replaceChildren();
  if (!c?.custom_motion) return;
  const points = c.custom_motion.points;
  const maxTime = clipDur(c);
  const lastT = points.at(-1).t;
  points.forEach((point, i) => {
    const row = document.createElement('div'); row.className = 'motion-point-row';
    const label = document.createElement('span'); label.textContent = `P${i + 1}`;
    const input = (value, title, min, max, step, key) => {
      const field = document.createElement('input'); field.type = 'number'; field.min = String(min); field.max = String(max); field.step = String(step); field.value = (+value).toFixed(1); field.title = title;
      field.onchange = () => {
        const before = snapshot();
        point[key] = Math.max(min, Math.min(max, +field.value || 0));
        if (key === 't') {
          c.custom_motion.points.sort((a, b) => a.t - b.t);
          syncMotionSpan(c);
        }
        renderMotionPointList(); renderMotionPath(); updateStageAt(P.playhead); syncInspector(); pushUndo(before); scheduleSave();
      };
      return field;
    };
    row.append(label,
      input(point.t, 'Time from clip start (seconds)', 0, maxTime, 0.1, 't'),
      input(point.x, 'Horizontal position (%)', 0, 100, 0.5, 'x'),
      input(point.y, 'Vertical position (%)', 0, 100, 0.5, 'y'));
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'sm'; remove.textContent = '×'; remove.title = 'Remove point';
    remove.disabled = points.length <= 2;
    remove.onclick = () => {
      const before = snapshot();
      points.splice(i, 1);
      syncMotionSpan(c);
      renderMotionPointList(); renderMotionPath(); updateStageAt(P.playhead); syncInspector(); pushUndo(before); scheduleSave();
    };
    row.appendChild(remove); host.appendChild(row);

    if (i < points.length - 1) {
      const next = points[i + 1];
      const oldGap = Math.max(0.01, next.t - point.t);
      const laterGaps = Math.max(0, lastT - next.t);
      const maxGap = Math.max(0.1, maxTime - point.t - laterGaps);
      const seg = document.createElement('div'); seg.className = 'motion-segment-row';
      const segLabel = document.createElement('span'); segLabel.className = 'motion-segment-label';
      segLabel.textContent = `P${i + 1} → P${i + 2}`;
      const field = document.createElement('input');
      field.type = 'number'; field.min = '0.1'; field.max = String(+maxGap.toFixed(1)); field.step = '0.1';
      field.value = oldGap.toFixed(1);
      field.title = `Travel time from P${i + 1} to P${i + 2} (seconds)`;
      field.onchange = () => {
        const before = snapshot();
        const gap = Math.max(0.1, Math.min(maxGap, +field.value || oldGap));
        const delta = gap - oldGap;
        next.t = point.t + gap;
        for (let j = i + 2; j < points.length; j++) points[j].t += delta;
        syncMotionSpan(c);
        renderMotionPointList(); renderMotionPath(); updateStageAt(P.playhead); syncInspector(); pushUndo(before); scheduleSave();
      };
      const suffix = document.createElement('span'); suffix.textContent = 's';
      seg.append(segLabel, field, suffix);
      host.appendChild(seg);
    }
  });
}

function motionPosition(c, localT) {
  const motion = c.custom_motion, pts = motion?.points;
  if (!motion?.enabled || !pts || pts.length < 2) return null;
  const first = pts[0].t, last = pts[pts.length - 1].t;
  const span = Math.max(0.01, motion.duration || last - first);
  let t = Math.max(0, localT);
  if (motion.mode === 'loop') t = first + (t % span);
  else if (motion.mode === 'reverse') t = first + span - (t % span);
  else if (motion.mode === 'pingpong') { const cycle = t % (span * 2); t = first + (cycle <= span ? cycle : span * 2 - cycle); }
  else t = first + Math.min(span, t);
  if (t <= first) return pts[0];
  if (t >= last) return pts[pts.length - 1];
  let b = pts.findIndex(p => p.t >= t);
  if (b <= 0) return pts[0];
  const a = pts[b - 1], next = pts[b], f = (t - a.t) / Math.max(0.001, next.t - a.t);
  return { x: a.x + (next.x - a.x) * f, y: a.y + (next.y - a.y) * f };
}

function createMotionPath(c) {
  if (!c.custom_motion) c.custom_motion = { enabled: true, mode: 'once', duration: clipDur(c), points: [
    { t: 0, x: c.x, y: c.y }, { t: Math.max(0.1, clipDur(c)), x: c.x, y: c.y }
  ] };
  c.custom_motion.enabled = true;
}

function addMotionWaypoint(c, position = null) {
  if (!c || c.kind !== 'image') return;
  const before = snapshot(), hadMotion = !!c.custom_motion; createMotionPath(c);
  const duration = Math.max(0.1, Math.min(clipDur(c), c.custom_motion.duration || clipDur(c)));
  const points = c.custom_motion.points;
  const occupied = points.map(p => p.t);
  const targetT = Math.max(0, Math.min(duration, P.playhead - c.at));
  let best = null;
  let nextPosition = position;
  if (position) {
    for (let i = 0; i <= Math.floor(duration * 10); i++) {
      const candidate = Math.min(duration, i / 10);
      if (occupied.some(t => Math.abs(t - candidate) < 0.075)) continue;
      if (best === null || Math.abs(candidate - targetT) < Math.abs(best - targetT)) best = candidate;
    }
  } else {
    // Keep the Add button chronological: insert after the latest waypoint and
    // before the endpoint, instead of choosing a free slot near the playhead.
    const previous = points.length > 2 ? points[points.length - 2] : points[0];
    const endpoint = points[points.length - 1];
    const middleT = (previous.t + endpoint.t) / 2;
    for (let i = 0; i <= Math.floor(duration * 10); i++) {
      const candidate = Math.min(duration, i / 10);
      if (candidate <= previous.t + 0.075 || candidate >= endpoint.t - 0.075) continue;
      if (occupied.some(t => Math.abs(t - candidate) < 0.075)) continue;
      if (best === null || Math.abs(candidate - middleT) < Math.abs(best - middleT)) best = candidate;
    }
    nextPosition = {
      x: (previous.x + endpoint.x) / 2,
      y: (previous.y + endpoint.y) / 2
    };
  }
  if (best === null) {
    if (!hadMotion) c.custom_motion = null;
    msg('No free waypoint time. Increase the clip duration or edit an existing point.'); return;
  }
  const pos = nextPosition || motionPosition(c, best) || { x: c.x, y: c.y };
  c.custom_motion.points.push({ t: best, x: pos.x, y: pos.y });
  c.custom_motion.points.sort((a, b) => a.t - b.t);
  P.motionEditId = c.id; setInspectorTab('animation');
  renderMotionPointList(); renderMotionPath(); syncInspector(); pushUndo(before); scheduleSave();
}

$('motionEditBtn').onclick = () => {
  const c = getClip(P.selId); if (!c || c.kind !== 'image') return;
  const before = snapshot(); createMotionPath(c);
  P.motionEditId = P.motionEditId === c.id ? null : c.id;
  if (P.motionEditId) setInspectorTab('animation');
  renderMotionPath(); syncInspector(); pushUndo(before); scheduleSave();
};
$('motionAddPointBtn').onclick = $('motionAddPointSideBtn').onclick = () => addMotionWaypoint(getClip(P.selId));
$('clearMotionBtn').onclick = () => {
  const c = getClip(P.selId); if (!c?.custom_motion) return;
  const before = snapshot(); c.custom_motion = null; P.motionEditId = null; setInspectorTab('transform');
  renderMotionPointList(); renderMotionPath(); updateStageAt(P.playhead); syncInspector(); pushUndo(before);
};
const MOTION_MODE_LABELS = {
  once: 'Once', loop: 'Repeat forward', reverse: 'Repeat backward', pingpong: 'Repeat both ways'
};

$('motionMode').addEventListener('change', () => {
  const c = getClip(P.selId);
  if (!c?.custom_motion) { syncInspector(); return; }
  const mode = $('motionMode').value;
  if (!MOTION_MODE_LABELS[mode]) { syncInspector(); return; }
  if (c.custom_motion.mode === mode) { syncInspector(); return; }
  const before = snapshot();
  c.custom_motion.mode = mode;
  syncInspector();
  updateStageAt(P.playhead, true);
  pushUndo(before);
  scheduleSave();
  msg(`Motion playback: ${MOTION_MODE_LABELS[mode]}`);
});
$('motionDuration').onchange = () => {
  const c = getClip(P.selId), m = c?.custom_motion; if (!m) return;
  const before = snapshot();
  const start = m.points[0].t;
  const available = Math.max(0.1, clipDur(c) - start);
  const old = Math.max(0.1, m.duration || motionSpan(m));
  const raw = +$('motionDuration').value;
  const next = Math.max(0.1, Math.min(available, Number.isFinite(raw) && raw > 0 ? raw : old));
  m.points.forEach(p => { p.t = start + (p.t - start) * next / old; });
  m.duration = next; m.points.sort((a, b) => a.t - b.t);
  renderMotionPointList(); renderMotionPath(); updateStageAt(P.playhead); syncInspector(); pushUndo(before); scheduleSave();
};
$('canvas').addEventListener('click', e => {
  const c = getClip(P.motionEditId);
  if (!c || e.target.closest('.motion-point')) return;
  const r = $('canvas').getBoundingClientRect();
  addMotionWaypoint(c, {
    x: Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)),
    y: Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100))
  });
});

function buildCssFilter(c) {
  let f = `brightness(${c.brightness}%) contrast(${c.contrast}%) saturate(${c.saturation}%) hue-rotate(${c.hue}deg) blur(${c.blur / 3}px)`;
  if (c.fx_preset === 'vivid') f += ' contrast(118%) saturate(142%) brightness(102%)';
  else if (c.fx_preset === 'bw') f += ' grayscale(100%) contrast(125%)';
  else if (c.fx_preset === 'vintage') f += ' sepia(85%) contrast(108%)';
  else if (c.fx_preset === 'cinema') f += ' contrast(112%) saturate(110%) hue-rotate(-8deg)';
  else if (c.fx_preset === 'invert') f += ' invert(100%)';
  if (c.sharpen > 0) f += ` contrast(${100 + c.sharpen * 0.12}%)`;
  return f;
}

function updateLayerGeometry(c) {
  const entry = mediaPool.get(c.id);
  if (!entry || !entry.layerEl) return;
  const layer = entry.layerEl;
  const isSel = c.id === P.selId;
  layer.classList.toggle('sel', isSel && c.kind !== 'text');
  layer.querySelectorAll('.handle, .crop-box').forEach(n => n.remove());

  if (c.kind === 'text') {
    normalizeTextClip(c);
    const box = entry.el;
    const textEl = entry.textEl || box.querySelector('.caption-text');
    const bgEl = entry.bgEl || box.querySelector('.cap-shape');
    const canvasW = $('canvas').clientWidth || 640;
    const ch = $('canvas').clientHeight || 360;
    const fontPx = Math.max(10, ch * c.text_size / 100);
    const boxW = Math.max(8, canvasW * c.text_w / 100);
    const boxH = Math.max(8, ch * c.text_h / 100);
    const shape = c.text_shape || 'none';
    Object.assign(box.style, {
      left: c.text_x + '%',
      top: c.text_y + '%',
      width: c.text_w + '%',
      height: c.text_h + '%'
    });
    box.classList.toggle('selected', isSel);
    box.querySelectorAll('.caption-handle, .caption-move-grip').forEach(n => n.remove());
    applyCaptionShapeVars(box, shape, c.text_bg, c.text_bg_opacity, fontPx, boxW, boxH);
    if (bgEl) bgEl.className = `cap-shape shape-${shape}`;
    if (textEl) {
      textEl.textContent = c.text || ' ';
      textEl.style.color = c.text_color;
      textEl.style.fontSize = fontPx + 'px';
    }
    if (isSel) {
      for (const h of ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se']) {
        const hd = document.createElement('div');
        hd.className = 'caption-handle ' + h;
        hd.dataset.captionHandle = h;
        hd.title = h.length === 2 ? 'Resize box' : (h === 'n' || h === 's' ? 'Resize height' : 'Resize width');
        box.appendChild(hd);
      }
      const grip = document.createElement('div');
      grip.className = 'caption-move-grip';
      grip.dataset.captionMove = '1';
      grip.title = 'Drag to move caption';
      grip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20"/><path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/></svg>';
      box.appendChild(grip);
    }
    return;
  }

  Object.assign(layer.style, {
    left: c.x + '%',
    top: c.y + '%',
    width: c.w + '%',
    height: c.h + '%',
    opacity: c.opacity / 100
  });

  const canvasW = $('canvas').clientWidth || 640;
  const canvasH = $('canvas').clientHeight || 360;
  const boxW = Math.max(10, canvasW * c.w / 100);
  const boxH = Math.max(10, canvasH * c.h / 100);
  const asset = getAsset(c.assetId);
  const natW = (c.kind === 'video' ? entry.el.videoWidth : entry.el.naturalWidth) || asset?.width || 16;
  const natH = (c.kind === 'video' ? entry.el.videoHeight : entry.el.naturalHeight) || asset?.height || 9;

  const inCropMode = isSel && P.cropMode;
  const cx = inCropMode ? 0 : c.crop_x / 100;
  const cy = inCropMode ? 0 : c.crop_y / 100;
  const cw = inCropMode ? 1 : Math.min(c.crop_w / 100, 1 - cx);
  const ch = inCropMode ? 1 : Math.min(c.crop_h / 100, 1 - cy);
  const z = inCropMode ? 1 : Math.max(1, c.zoom / 100);
  const rw = cw / z, rh = ch / z;
  const rx = cx + cw * (1 - 1 / z) / 2, ry = cy + ch * (1 - 1 / z) / 2;

  const cropAR = (natW * rw) / Math.max(1, natH * rh);
  const rot90 = (c.rotate % 180) !== 0;
  const effAR = rot90 ? (1 / cropAR) : cropAR;

  let fw = boxW, fh = boxH;
  if (c.fit === 'contain') {
    if (boxW / boxH > effAR) { fh = boxH; fw = boxH * effAR; }
    else { fw = boxW; fh = boxW / effAR; }
  } else if (c.fit === 'cover') {
    if (boxW / boxH > effAR) { fw = boxW; fh = boxW / effAR; }
    else { fh = boxH; fw = boxH * effAR; }
  }

  const unrotW = rot90 ? fh : fw;
  const unrotH = rot90 ? fw : fh;
  const frame = layer.querySelector('.layer-frame');
  frame.style.width = unrotW + 'px';
  frame.style.height = unrotH + 'px';
  frame.style.transform = `rotate(${c.rotate}deg) scale(${c.flip_h ? -1 : 1},${c.flip_v ? -1 : 1})`;

  Object.assign(entry.el.style, {
    width: (100 / rw) + '%',
    height: (100 / rh) + '%',
    left: -(rx / rw * 100) + '%',
    top: -(ry / rh * 100) + '%',
    filter: buildCssFilter(c),
    imageRendering: c.pixelate > 0 ? 'pixelated' : 'auto'
  });

  const vigEl = layer.querySelector('.layer-fx-vignette');
  if (vigEl) {
    vigEl.style.background = c.vignette > 0
      ? `radial-gradient(circle, transparent ${Math.max(18, 60 - c.vignette * 0.35)}%, rgba(0,0,0,${(0.35 + c.vignette * 0.0055).toFixed(2)}) 100%)`
      : 'none';
  }
  const grnEl = layer.querySelector('.layer-fx-grain');
  if (grnEl) {
    grnEl.style.opacity = c.grain > 0 ? (c.grain / 100 * 0.7).toFixed(2) : '0';
  }

  if (isSel && !inCropMode) {
    for (const h of ['nw', 'ne', 'sw', 'se']) {
      const hd = document.createElement('div');
      hd.className = 'handle ' + h;
      hd.dataset.handle = h;
      layer.appendChild(hd);
    }
  }
  if (inCropMode) {
    const cb = document.createElement('div');
    cb.className = 'crop-box';
    Object.assign(cb.style, {
      left: c.crop_x + '%',
      top: c.crop_y + '%',
      width: c.crop_w + '%',
      height: c.crop_h + '%'
    });
    for (const h of ['nw', 'ne', 'sw', 'se']) {
      const hd = document.createElement('div');
      hd.className = 'handle ' + h;
      hd.dataset.cropHandle = h;
      cb.appendChild(hd);
    }
    frame.appendChild(cb);
  }
}

function transitionStep(type, p, isOut) {
  // Returns { op, clipPath, transform, black } for normalized p in [0..1] (0 = hidden, 1 = visible)
  const k = 1 - p;
  if (type === 'fade' || type === 'dissolve') return { op: p, clipPath: '', transform: '', black: 0 };
  if (type === 'fadeblack') return { op: 1, clipPath: '', transform: '', black: k };
  if (type === 'wipeleft') return { op: 1, clipPath: isOut ? `inset(0 ${k * 100}% 0 0)` : `inset(0 0 0 ${k * 100}%)`, transform: '', black: 0 };
  if (type === 'wiperight') return { op: 1, clipPath: isOut ? `inset(0 0 0 ${k * 100}%)` : `inset(0 ${k * 100}% 0 0)`, transform: '', black: 0 };
  if (type === 'wipeup') return { op: 1, clipPath: isOut ? `inset(0 0 ${k * 100}% 0)` : `inset(${k * 100}% 0 0 0)`, transform: '', black: 0 };
  if (type === 'wipedown') return { op: 1, clipPath: isOut ? `inset(${k * 100}% 0 0 0)` : `inset(0 0 ${k * 100}% 0)`, transform: '', black: 0 };
  if (type === 'circleopen' || type === 'circleclose') return { op: 1, clipPath: `circle(${p * 75}% at 50% 50%)`, transform: '', black: 0 };
  if (type === 'slideleft') return { op: 1, clipPath: '', transform: `translateX(${(isOut ? -k : k) * 100}%)`, black: 0 };
  if (type === 'slideright') return { op: 1, clipPath: '', transform: `translateX(${(isOut ? k : -k) * 100}%)`, black: 0 };
  if (type === 'slideup') return { op: 1, clipPath: '', transform: `translateY(${(isOut ? -k : k) * 100}%)`, black: 0 };
  if (type === 'slidedown') return { op: 1, clipPath: '', transform: `translateY(${(isOut ? k : -k) * 100}%)`, black: 0 };
  if (type === 'zoomin') return { op: p, clipPath: '', transform: `scale(${0.25 + 0.75 * p})`, black: 0 };
  return { op: 1, clipPath: '', transform: '', black: 0 };
}

function applyLiveMotionAndTransitions(c, entry, t) {
  if (!entry.layerEl) return;
  const d = clipDur(c);
  const localT = Math.max(0, Math.min(d, t - c.at));
  const prog = d > 0 ? localT / d : 0;

  let dIn = c.trans_in !== 'none' ? Math.min(Math.max(0.05, c.trans_in_dur), d * 0.48) : 0;
  let dOut = c.trans_out !== 'none' ? Math.min(Math.max(0.05, c.trans_out_dur), d * 0.48) : 0;
  let typeIn = c.trans_in;
  let typeOut = c.trans_out;
  if (c.fade > 0) {
    if (dIn === 0) { dIn = Math.min(c.fade, d * 0.48); typeIn = 'fade'; }
    if (dOut === 0) { dOut = Math.min(c.fade, d * 0.48); typeOut = 'fade'; }
  }

  let opMul = 1, clipPath = '', transTf = '', blackOp = 0;
  if (dIn > 0 && localT < dIn) {
    const r = transitionStep(typeIn, Math.max(0, Math.min(1, localT / dIn)), false);
    opMul *= r.op; clipPath = r.clipPath; transTf = r.transform; blackOp = Math.max(blackOp, r.black);
  }
  if (dOut > 0 && localT > d - dOut) {
    const r = transitionStep(typeOut, Math.max(0, Math.min(1, (d - localT) / dOut)), true);
    opMul *= r.op;
    if (r.clipPath) clipPath = r.clipPath;
    if (r.transform) transTf = r.transform;
    blackOp = Math.max(blackOp, r.black);
  }

  if (c.kind === 'text') {
    entry.el.style.opacity = opMul;
    return;
  }

  entry.layerEl.style.opacity = (c.opacity / 100) * opMul;
  const pos = c.kind === 'image' ? motionPosition(c, localT) : null;
  entry.layerEl.style.left = (pos?.x ?? c.x) + '%';
  entry.layerEl.style.top = (pos?.y ?? c.y) + '%';
  const clipEl = entry.layerEl.querySelector('.layer-clip');
  if (clipEl) {
    clipEl.style.clipPath = clipPath || 'none';
    clipEl.style.transform = transTf || 'none';
  }
  const fbEl = entry.layerEl.querySelector('.layer-fadeblack');
  if (fbEl) fbEl.style.opacity = blackOp;

  const rotEl = entry.layerEl.querySelector('.layer-rot');
  if (rotEl) {
    let mTf = 'none';
    if (c.motion === 'zoom_in') mTf = `scale(${(1 + 0.18 * prog).toFixed(4)})`;
    else if (c.motion === 'zoom_out') mTf = `scale(${(1.18 - 0.18 * prog).toFixed(4)})`;
    else if (c.motion === 'pan_left') mTf = `scale(1.18) translateX(${((prog - 0.5) * 14).toFixed(2)}%)`;
    else if (c.motion === 'pan_right') mTf = `scale(1.18) translateX(${((0.5 - prog) * 14).toFixed(2)}%)`;
    rotEl.style.transform = mTf;
  }
}

function updateStageAt(t, forceSeek = false) {
  const dur = totalDur();
  const frame = secondsToFrames(t, P.frameRate);
  const endFrame = secondsToFrames(dur, P.frameRate);
  $('timeReadout').textContent = `F${frame} · ${formatFrameTimecode(t)} · ${t.toFixed(3)}s / ${dur.toFixed(3)}s (${endFrame}f)`;
  $('playhead').style.left = (TRACK_HDR_W + t * P.pxPerSec) + 'px';

  for (const c of P.clips) {
    const entry = mediaPool.get(c.id);
    if (!entry) continue;
    const tr = getTrack(c.trackId);
    const d = clipDur(c);
    const active = t >= c.at && t < c.at + d;
    const visible = active && !(tr && tr.hidden);

    if (entry.layerEl) entry.layerEl.hidden = !visible;
    if (visible) applyLiveMotionAndTransitions(c, entry, t);

    if (c.kind === 'video' || c.kind === 'audio') {
      const el = entry.el;
      el.muted = c.mute || (tr && tr.muted);
      el.volume = Math.min(1, Math.max(0, c.volume / 100));
      el.playbackRate = Math.max(0.25, Math.min(4, c.speed));

      if (active) {
        const target = Math.max(0, c.in_time + (t - c.at) * c.speed);
        if (P.playing) {
          if (el.readyState >= 1 && Math.abs(el.currentTime - target) > 0.3) el.currentTime = target;
          if (el.paused) el.play().catch(() => {});
        } else {
          if (!el.paused) el.pause();
          if (el.readyState >= 1 && (forceSeek || Math.abs(el.currentTime - target) > 0.03)) {
            el.currentTime = target;
          }
        }
      } else {
        if (!el.paused) el.pause();
      }
    }
  }
}

// Stage mouse interactions
function attachStageLayerEvents(layer, cid) {
  layer.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const c = getClip(cid);
    if (!c) return;
    if (P.motionEditId === cid) return;
    if (P.selId !== cid) selectClip(cid);

    const prev = snapshot();
    const canvasRect = $('canvas').getBoundingClientRect();
    const startX = e.clientX, startY = e.clientY;

    if (c.kind === 'text') {
      e.preventDefault();
      const handle = e.target.closest?.('.caption-handle')?.dataset.captionHandle || null;
      if (handle) {
        const sw = c.text_w, sh = c.text_h, scx = c.text_x, scy = c.text_y;
        const minW = 10, maxW = 100, minH = 4, maxH = 60;
        const onMove = ev => {
          const dx = (ev.clientX - startX) / Math.max(10, canvasRect.width) * 100;
          const dy = (ev.clientY - startY) / Math.max(10, canvasRect.height) * 100;
          let left = scx - sw / 2, right = scx + sw / 2;
          let top = scy - sh / 2, bottom = scy + sh / 2;
          if (handle.includes('e')) right = Math.max(left + minW, Math.min(left + maxW, right + dx));
          if (handle.includes('w')) left = Math.min(right - minW, Math.max(right - maxW, left + dx));
          if (handle.includes('s')) bottom = Math.max(top + minH, Math.min(top + maxH, bottom + dy));
          if (handle.includes('n')) top = Math.min(bottom - minH, Math.max(bottom - maxH, top + dy));
          const nw = right - left, nh = bottom - top;
          c.text_w = Math.round(nw * 2) / 2;
          c.text_h = Math.round(nh * 2) / 2;
          c.text_x = Math.round(((left + right) / 2) * 2) / 2;
          c.text_y = Math.round(((top + bottom) / 2) * 2) / 2;
          updateLayerGeometry(c);
          syncInspector();
        };
        const onUp = () => {
          pushUndo(prev);
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return;
      }
      const sx = c.text_x, sy = c.text_y;
      const onMove = ev => {
        let nx = Math.max(0, Math.min(100, sx + (ev.clientX - startX) / canvasRect.width * 100));
        let ny = Math.max(0, Math.min(100, sy + (ev.clientY - startY) / canvasRect.height * 100));
        const snapX = Math.abs(nx - 50) < 1.8;
        const snapY = Math.abs(ny - 50) < 1.8;
        if (snapX) nx = 50;
        if (snapY) ny = 50;
        $('guideX').hidden = !snapX;
        $('guideY').hidden = !snapY;
        c.text_x = Math.round(nx * 2) / 2;
        c.text_y = Math.round(ny * 2) / 2;
        updateLayerGeometry(c);
        syncInspector();
      };
      const onUp = () => {
        $('guideX').hidden = true; $('guideY').hidden = true;
        pushUndo(prev);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    const cropHandle = e.target.dataset.cropHandle;
    const isCropDrag = P.cropMode && (cropHandle || e.target.classList.contains('crop-box'));
    if (isCropDrag) {
      const frameRect = layer.querySelector('.layer-frame').getBoundingClientRect();
      const scx = c.crop_x, scy = c.crop_y, scw = c.crop_w, sch = c.crop_h;
      const onMove = ev => {
        const dx = (ev.clientX - startX) / Math.max(10, frameRect.width) * 100;
        const dy = (ev.clientY - startY) / Math.max(10, frameRect.height) * 100;
        if (!cropHandle) {
          c.crop_x = Math.max(0, Math.min(100 - scw, scx + dx));
          c.crop_y = Math.max(0, Math.min(100 - sch, scy + dy));
        } else {
          let nx = scx, ny = scy, nw = scw, nh = sch;
          if (cropHandle.includes('e')) nw = Math.max(10, Math.min(100 - scx, scw + dx));
          if (cropHandle.includes('s')) nh = Math.max(10, Math.min(100 - scy, sch + dy));
          if (cropHandle.includes('w')) {
            const shift = Math.max(-scx, Math.min(scw - 10, dx));
            nx = scx + shift; nw = scw - shift;
          }
          if (cropHandle.includes('n')) {
            const shift = Math.max(-scy, Math.min(sch - 10, dy));
            ny = scy + shift; nh = sch - shift;
          }
          c.crop_x = nx; c.crop_y = ny; c.crop_w = nw; c.crop_h = nh;
        }
        updateLayerGeometry(c);
        syncInspector();
      };
      const onUp = () => {
        pushUndo(prev);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    const handle = e.target.dataset.handle;
    const sx = c.x, sy = c.y, sw = c.w, sh = c.h;
    const onMove = ev => {
      const dx = (ev.clientX - startX) / canvasRect.width * 100;
      const dy = (ev.clientY - startY) / canvasRect.height * 100;
      if (!handle) {
        let nx = sx + dx, ny = sy + dy;
        const snapX = Math.abs((nx + sw / 2) - 50) < 1.6;
        const snapY = Math.abs((ny + sh / 2) - 50) < 1.6;
        if (snapX) nx = 50 - sw / 2;
        if (snapY) ny = 50 - sh / 2;
        $('guideX').hidden = !snapX;
        $('guideY').hidden = !snapY;
        c.x = Math.round(nx * 2) / 2;
        c.y = Math.round(ny * 2) / 2;
      } else {
        let nx = sx, ny = sy, nw = sw, nh = sh;
        if (handle.includes('e')) nw = Math.max(5, sw + dx);
        if (handle.includes('s')) nh = Math.max(5, sh + dy);
        if (handle.includes('w')) {
          const shift = Math.min(sw - 5, dx);
          nx = sx + shift; nw = sw - shift;
        }
        if (handle.includes('n')) {
          const shift = Math.min(sh - 5, dy);
          ny = sy + shift; nh = sh - shift;
        }
        c.x = Math.round(nx * 2) / 2;
        c.y = Math.round(ny * 2) / 2;
        c.w = Math.round(nw * 2) / 2;
        c.h = Math.round(nh * 2) / 2;
      }
      updateLayerGeometry(c);
      syncInspector();
    };
    const onUp = () => {
      $('guideX').hidden = true; $('guideY').hidden = true;
      pushUndo(prev);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });
}

// Thumbnail generator for videos
function generateVideoThumb(asset) {
  const v = document.createElement('video');
  v.src = asset.url;
  v.muted = true;
  v.preload = 'metadata';
  v.onloadeddata = () => { v.currentTime = Math.min(0.4, (asset.duration || 1) / 3); };
  v.onseeked = () => {
    try {
      const cvs = document.createElement('canvas');
      cvs.width = 160; cvs.height = 90;
      cvs.getContext('2d').drawImage(v, 0, 0, 160, 90);
      asset.thumb = cvs.toDataURL('image/jpeg', 0.7);
      renderAssets();
    } catch {}
    v.src = '';
  };
}

// Assets grid
function renderAssets() {
  const list = $('assetsList');
  list.innerHTML = '';
  if (!P.assets.length) {
    list.innerHTML = '<div class="empty-hint dim">Drop video, image, or audio files anywhere, or click + Import.</div>';
    return;
  }
  for (const a of P.assets) {
    const card = document.createElement('div');
    card.className = 'asset-card';
    card.dataset.assetId = a.id;
    card.draggable = true;
    card.ondragstart = e => e.dataTransfer.setData('text/asset-id', a.id);

    const badgeCls = a.kind === 'image' ? 'img' : a.kind === 'audio' ? 'aud' : '';
    const badgeTxt = a.kind === 'image' ? 'IMG' : a.kind === 'audio' ? 'AUD' : 'VID';
    const thumbUrl = a.kind === 'image' ? a.url : a.thumb;
    const durTxt = a.kind === 'image' ? `${a.width}×${a.height}` : `${a.duration.toFixed(1)}s`;

    const thumbHtml = thumbUrl
      ? `<img src="${thumbUrl}" alt="">`
      : (a.kind === 'audio'
        ? `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#4ea8de" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`
        : `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#8f96a3" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><polygon points="10,9 16,12 10,15" fill="#8f96a3"/></svg>`);

    card.innerHTML = `
      <div class="asset-thumb">
        ${thumbHtml}
        <span class="asset-badge ${badgeCls}">${badgeTxt}</span>
        <span class="asset-dur">${durTxt}</span>
      </div>
      <div class="asset-info">
        <div class="asset-name" title="${a.name}">${a.name}</div>
        <div class="asset-actions">
          ${a.kind !== 'audio' ? '<button class="add-base">+ Base</button><button class="add-ov">+ Overlay</button>' : '<button class="add-base">+ Track</button>'}
        </div>
      </div>`;
    card.querySelector('.add-base').onclick = () => addAssetClip(a, 'base');
    const ovBtn = card.querySelector('.add-ov');
    if (ovBtn) ovBtn.onclick = () => addAssetClip(a, 'overlay');
    list.appendChild(card);
  }
}

// Timeline UI
function renderTimeline() {
  const dur = Math.max(12, totalDur() + 4);
  const laneW = Math.ceil(dur * P.pxPerSec);
  $('tlInner').style.width = (TRACK_HDR_W + laneW) + 'px';

  const ruler = $('tlRuler');
  ruler.innerHTML = '';
  const step = P.pxPerSec >= 90 ? 1 : P.pxPerSec >= 40 ? 2 : 5;
  for (let t = 0; t <= dur; t += step) {
    const tk = document.createElement('div');
    tk.className = 'tl-tick';
    tk.style.left = (t * P.pxPerSec) + 'px';
    tk.textContent = t + 's';
    ruler.appendChild(tk);
  }

  const container = $('tlTracks');
  container.innerHTML = '';
  const tracksTopDown = [...P.tracks].reverse();
  for (const tr of tracksTopDown) {
    const row = document.createElement('div');
    row.className = 'tl-track';
    const hdr = document.createElement('div');
    hdr.className = 'tl-track-hdr';
    hdr.dataset.trackId = tr.id;
    hdr.innerHTML = `
      <div class="tl-track-title">
        <span>${tr.name}</span>
        ${P.tracks.length > 1 ? '<button class="rm-tr" title="Remove track">×</button>' : ''}
      </div>
      <div class="tl-track-btns">
        <button class="tr-mute ${tr.muted ? 'active' : ''}" title="Mute track">${tr.muted ? 'Muted' : 'Audio'}</button>
        <button class="tr-hide ${tr.hidden ? 'active' : ''}" title="Hide track">${tr.hidden ? 'Hidden' : 'Show'}</button>
      </div>`;
    hdr.querySelector('.tr-mute').onclick = () => { tr.muted = !tr.muted; renderTimeline(); updateStageAt(P.playhead); scheduleSave(); };
    hdr.querySelector('.tr-hide').onclick = () => { tr.hidden = !tr.hidden; renderTimeline(); updateStageAt(P.playhead); scheduleSave(); };
    const rm = hdr.querySelector('.rm-tr');
    if (rm) rm.onclick = () => removeTrack(tr.id);

    const lane = document.createElement('div');
    lane.className = 'tl-lane';
    lane.dataset.trackId = tr.id;

    lane.ondragover = e => { e.preventDefault(); lane.classList.add('over'); };
    lane.ondragleave = () => lane.classList.remove('over');
    lane.ondrop = e => {
      e.preventDefault();
      lane.classList.remove('over');
      const aid = e.dataTransfer.getData('text/asset-id');
      const asset = getAsset(aid);
      if (!asset) return;
      const prev = snapshot();
      const rect = lane.getBoundingClientRect();
      const at = Math.max(0, Math.round((e.clientX - rect.left) / P.pxPerSec * 10) / 10);
      const isOverlay = tr.id !== P.tracks[0].id && asset.kind !== 'audio';
      const c = makeClip({
        assetId: asset.id, kind: asset.kind, name: asset.name, trackId: tr.id, at,
        in_time: 0, out_time: asset.duration || 5,
        duration: asset.kind === 'image' ? 5 : (asset.duration || 5),
        x: isOverlay ? 55 : 0, y: isOverlay ? 55 : 0,
        w: isOverlay ? 40 : 100, h: isOverlay ? 40 : 100
      });
      P.clips.push(c);
      pushUndo(prev);
      selectClip(c.id);
      renderAll();
    };

    for (const c of P.clips.filter(cl => cl.trackId === tr.id)) {
      const blk = document.createElement('div');
      const kindCls = c.kind === 'image' ? 'img' : c.kind === 'audio' ? 'aud' : c.kind === 'text' ? 'txt' : '';
      blk.className = `clip-block ${kindCls} ${c.id === P.selId ? 'sel' : ''}`;
      blk.dataset.clipId = c.id;
      const d = clipDur(c);
      const wPx = Math.max(20, d * P.pxPerSec);
      blk.style.left = (c.at * P.pxPerSec) + 'px';
      blk.style.width = wPx + 'px';
      const hasFx = c.fx_preset !== 'none' || c.motion !== 'none' || c.vignette > 0 || c.grain > 0 || c.sharpen > 0 || c.pixelate > 0;
      blk.innerHTML = `${c.trans_in !== 'none' ? '<div class="clip-trans-in" title="In: ' + c.trans_in + '"></div>' : ''}`
        + `<div class="clip-trim l"></div>`
        + `<span class="clip-label">${c.kind === 'text' ? 'T: ' + (c.text || 'Text') : c.name}${hasFx ? '<span class="clip-fx-tag">FX</span>' : ''}</span>`
        + `<span class="clip-dur">${d.toFixed(1)}s</span>`
        + `<div class="clip-trim r"></div>`
        + `${c.trans_out !== 'none' ? '<div class="clip-trans-out" title="Out: ' + c.trans_out + '"></div>' : ''}`;
      attachClipBlockEvents(blk, c);
      lane.appendChild(blk);
    }

    row.appendChild(hdr);
    row.appendChild(lane);
    container.appendChild(row);
  }
  updateStageAt(P.playhead);
}

function snapTime(t, ignoreId) {
  const frameSnapped = snapProjectTime(t);
  if (!P.snap) return frameSnapped;
  const pts = [0, P.playhead];
  for (const c of P.clips) {
    if (c.id === ignoreId) continue;
    pts.push(c.at, c.at + clipDur(c));
  }
  for (const p of pts) {
    if (Math.abs(frameSnapped - p) <= Math.max(frameDuration() * 1.5, 0.02)) return snapProjectTime(p);
  }
  return frameSnapped;
}

function attachClipBlockEvents(blk, c) {
  blk.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    e.stopPropagation();
    selectClip(c.id);
    const prev = snapshot();
    const startX = e.clientX;
    const isLeft = e.target.classList.contains('l');
    const isRight = e.target.classList.contains('r');
    const origAt = c.at, origIn = c.in_time, origOut = c.out_time, origDur = c.duration;
    const asset = c.assetId ? getAsset(c.assetId) : null;
    const maxSrc = asset ? asset.duration : 600;
      const minSrcStep = frameDuration(sourceFrameRate(c));
      const minTlStep = frameDuration(P.frameRate);

    const onMove = ev => {
      const dt = (ev.clientX - startX) / P.pxPerSec;
      if (isLeft) {
        if (c.kind === 'video' || c.kind === 'audio') {
          const maxDt = ((origOut - origIn) / c.speed) - minTlStep;
          const clamped = Math.max(-origAt, Math.max(-origIn / c.speed, Math.min(maxDt, dt)));
          c.at = snapProjectTime(origAt + clamped);
          const actualDelta = c.at - origAt;
          c.in_time = Math.max(0, Math.min(origOut - minSrcStep, snapSourceTime(c, origIn + actualDelta * c.speed)));
        } else {
          const clamped = Math.max(-origAt, Math.min(origDur - minTlStep, dt));
          c.at = snapProjectTime(origAt + clamped);
          c.duration = Math.max(minTlStep, snapProjectTime(origDur - (c.at - origAt)));
        }
      } else if (isRight) {
        if (c.kind === 'video' || c.kind === 'audio') {
          c.out_time = Math.max(c.in_time + minSrcStep, Math.min(maxSrc, snapSourceTime(c, origOut + dt * c.speed)));
        } else {
          c.duration = Math.max(minTlStep, snapProjectTime(origDur + dt));
        }
      } else {
        c.at = snapTime(Math.max(0, origAt + dt), c.id);
        const elUnder = document.elementFromPoint(ev.clientX, ev.clientY);
        const lane = elUnder?.closest?.('.tl-lane');
        if (lane && +lane.dataset.trackId !== c.trackId) {
          c.trackId = +lane.dataset.trackId;
          renderStageLayers();
        }
      }
      renderTimeline();
      syncInspector();
    };
    const onUp = () => {
      pushUndo(prev);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      renderStageLayers();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });
}

// Ruler scrubbing
$('tlRuler').addEventListener('mousedown', e => {
  const scrub = ev => {
    const rect = $('tlRuler').getBoundingClientRect();
    const t = Math.max(0, Math.min(Math.max(frameDuration(), totalDur()), (ev.clientX - rect.left) / P.pxPerSec));
    P.playhead = snapProjectTime(t);
    updateStageAt(P.playhead, true);
  };
  scrub(e);
  const onMove = ev => scrub(ev);
  const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
});

// Resizable timeline splitter
$('splitter').addEventListener('mousedown', e => {
  e.preventDefault();
  $('splitter').classList.add('dragging');
  const startY = e.clientY;
  const startH = $('tl').getBoundingClientRect().height;
  const onMove = ev => {
    const nh = Math.max(150, Math.min(window.innerHeight * 0.55, startH + (startY - ev.clientY)));
    document.documentElement.style.setProperty('--tl-h', nh + 'px');
    layoutCanvas();
  };
  const onUp = () => {
    $('splitter').classList.remove('dragging');
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    renderStageLayers();
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
});

// Playback & Transport
function togglePlay() {
  if (!P.clips.length) return;
  P.playing = !P.playing;
  $('playBtn').textContent = P.playing ? 'Pause' : 'Play';
  if (P.playing) {
    if (P.playhead >= totalDur() - 0.05) P.playhead = 0;
    lastTick = performance.now();
    const step = now => {
      if (!P.playing) return;
      const dt = (now - lastTick) / 1000;
      lastTick = now;
      P.playhead += dt;
      if (P.playhead >= totalDur()) P.playhead = 0;
      updateStageAt(P.playhead);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  } else {
    cancelAnimationFrame(rafId);
    updateStageAt(P.playhead, true);
  }
}

$('playBtn').onclick = togglePlay;
function stepPlayheadFrames(delta) {
  const current = secondsToFrames(P.playhead, P.frameRate);
  const end = secondsToFrames(totalDur(), P.frameRate);
  P.playhead = framesToSeconds(Math.max(0, Math.min(end, current + delta)), P.frameRate);
  updateStageAt(P.playhead, true);
}
$('stepBackBtn').onclick = () => stepPlayheadFrames(-1);
$('stepFwdBtn').onclick = () => stepPlayheadFrames(1);

document.addEventListener('keydown', e => {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) {
    e.preventDefault(); redo(); return;
  }
  if (e.key === 'Escape' && P.frameResizeMode) {
    e.preventDefault();
    setFrameResizeMode(false);
    return;
  }
  if (typing) return;
  if (e.key === ',') { e.preventDefault(); stepPlayheadFrames(-1); return; }
  if (e.key === '.') { e.preventDefault(); stepPlayheadFrames(1); return; }
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  if (e.key.toLowerCase() === 's') { e.preventDefault(); $('splitBtn').click(); }
  if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); }
});

// Inspector sync
function syncInspector() {
  const c = getClip(P.selId);
  $('inspEmpty').hidden = !!c;
  $('clipInsp').hidden = !c;
  $('cropModeBtn').hidden = !c || c.kind === 'audio' || c.kind === 'text';
  $('cropModeBtn').classList.toggle('active', P.cropMode);
  $('cropModeBtnSide').classList.toggle('active', P.cropMode);

  if (!c) {
    $('inspTitle').textContent = 'Inspector';
    $('motionEditBtn').disabled = true; $('motionAddPointBtn').disabled = true;
    $('motionAddPointSideBtn').disabled = true; $('clearMotionBtn').disabled = true;
    $('motionHelp').textContent = 'Select an image clip on the timeline to create a motion path.';
    renderMotionPointList();
    return;
  }
  const tr = getTrack(c.trackId);
  $('inspTitle').textContent = `${c.kind === 'text' ? 'Text' : c.name} · ${tr ? tr.name : ''}`;

  const isVis = c.kind === 'video' || c.kind === 'image';
  const isTxt = c.kind === 'text';
  const isAud = c.kind === 'audio';

  document.querySelector('[data-tab="transform"]').hidden = !isVis;
  document.querySelector('[data-tab="crop"]').hidden = !isVis;
  document.querySelector('[data-tab="color"]').hidden = !isVis;
  document.querySelector('[data-tab="text"]').hidden = !isTxt;
  document.querySelector('[data-tab="animation"]').hidden = !(c.kind === 'image' && !!c.custom_motion);
  document.querySelector('[data-tab="audio"]').hidden = false;

  // Ensure active tab is valid for clip kind
  if (isAud && P.activeTab !== 'audio') setInspectorTab('audio');
  else if (isTxt && !['text', 'audio'].includes(P.activeTab)) setInspectorTab('text');
  else if (isVis && P.activeTab === 'text') setInspectorTab('transform');
  else if (!(c.kind === 'image' && c.custom_motion) && P.activeTab === 'animation') setInspectorTab('transform');
  else setInspectorTab(P.activeTab);

  $('g-snd').hidden = !(c.kind === 'video' || isAud);
  $('motionEditBtn').disabled = c.kind !== 'image';
  $('motionAddPointBtn').disabled = c.kind !== 'image';
  $('motionAddPointSideBtn').disabled = c.kind !== 'image' || !c.custom_motion;
  $('clearMotionBtn').disabled = !c.custom_motion;

  $('bx').value = c.x; $('by').value = c.y; $('bw').value = c.w; $('bh').value = c.h; $('op').value = c.opacity;
  $('fit').value = c.fit;
  $('cx').value = c.crop_x; $('cy').value = c.crop_y; $('cw').value = c.crop_w; $('ch').value = c.crop_h; $('zoom').value = c.zoom;
  $('speed').value = Math.round(c.speed * 100); $('vol').value = c.volume; $('mute').checked = c.mute;
  $('br').value = c.brightness; $('co').value = c.contrast; $('sa').value = c.saturation;
  $('hu').value = c.hue; $('bl').value = c.blur; $('fade').value = Math.round(c.fade * 10);
  $('vig').value = c.vignette; $('grn').value = c.grain; $('shp').value = c.sharpen; $('pix').value = c.pixelate;
  $('fxPreset').value = c.fx_preset; $('motion').value = c.motion;
  $('transIn').value = c.trans_in; $('transInDur').value = c.trans_in_dur;
  $('transOut').value = c.trans_out; $('transOutDur').value = c.trans_out_dur;
  $('motionMode').value = c.custom_motion?.mode || 'once';
  $('motionDuration').value = c.custom_motion?.duration || clipDur(c);
  $('motionDuration').max = Math.max(0.1, clipDur(c) - (c.custom_motion?.points?.[0]?.t || 0));
  $('motionEditBtn').textContent = P.motionEditId === c.id ? 'Finish editing' : (c.custom_motion ? 'Edit path' : 'Create path');
  $('motionHelp').textContent = c.kind !== 'image'
    ? 'Select an image clip on the timeline to create a motion path.'
    : P.motionEditId === c.id
      ? 'Move the playhead, then add a waypoint or click the preview. Drag numbered points to position them.'
      : c.custom_motion ? `${c.custom_motion.points.length} points · open Animation to set timing and repeat.`
        : 'Create a custom motion path for the selected image clip.';
  renderMotionPointList();

  for (const [id, key] of FX_DRAWER_SL) {
    $(id).value = c[key];
    $(id + 'v').textContent = c[key] + '%';
  }
  document.querySelectorAll('[data-fx-look]').forEach(b => b.classList.toggle('active', b.dataset.fxLook === c.fx_preset));
  document.querySelectorAll('[data-motion]').forEach(b => b.classList.toggle('active', b.dataset.motion === c.motion));
  document.querySelectorAll('#transGrid [data-trans]').forEach(b => {
    const tgt = $('transTarget').value;
    const cur = tgt === 'out' ? c.trans_out : c.trans_in;
    b.classList.toggle('active', b.dataset.trans === cur);
  });

  $('cAt').value = c.at.toFixed(2);
  $('cAt').step = frameDuration().toFixed(6);
  $('cDurWrap').hidden = !(c.kind === 'image' || c.kind === 'text');
  $('cTrimWrap').hidden = !(c.kind === 'video' || c.kind === 'audio');
  $('cDur').value = c.duration.toFixed(2);
  $('cDur').step = frameDuration().toFixed(6);
  $('cIn').value = c.in_time.toFixed(2);
  $('cIn').step = frameDuration(sourceFrameRate(c)).toFixed(6);
  $('cOut').value = (c.out_time ?? 5).toFixed(2);
  $('cOut').step = frameDuration(sourceFrameRate(c)).toFixed(6);

  $('tx').value = c.text; $('tco').value = c.text_color;
  if (isTxt) normalizeTextClip(c);
  $('tbco').value = c.text_bg || '#000000';
  $('tsz').value = c.text_size; $('tpx').value = c.text_x; $('tpy').value = c.text_y;
  $('twd').value = c.text_w ?? 70; $('tht').value = c.text_h ?? 14; $('tbo').value = c.text_bg_opacity ?? 55;
  const capShape = c.text_shape || (c.text_box === false ? 'none' : 'rounded');
  document.querySelectorAll('#inspShapePicker .shape-card').forEach(b => b.classList.toggle('active', b.dataset.shape === capShape));

  for (const g in SL) {
    for (const [id, , , , , u] of SL[g]) {
      $(id + 'v').textContent = fmtVal($(id).value, u);
    }
  }
}

function applyInspectorToClip() {
  const c = getClip(P.selId);
  if (!c) return;
  c.x = +$('bx').value; c.y = +$('by').value; c.w = +$('bw').value; c.h = +$('bh').value; c.opacity = +$('op').value;
  c.fit = $('fit').value;
  c.crop_x = +$('cx').value; c.crop_y = +$('cy').value; c.crop_w = +$('cw').value; c.crop_h = +$('ch').value; c.zoom = +$('zoom').value;
  c.speed = +$('speed').value / 100; c.volume = +$('vol').value; c.mute = $('mute').checked;
  c.brightness = +$('br').value; c.contrast = +$('co').value; c.saturation = +$('sa').value;
  c.hue = +$('hu').value; c.blur = +$('bl').value; c.fade = +$('fade').value / 10;
  c.vignette = +$('vig').value; c.grain = +$('grn').value; c.sharpen = +$('shp').value; c.pixelate = +$('pix').value;
  c.fx_preset = $('fxPreset').value; c.motion = $('motion').value;
  c.trans_in = $('transIn').value; c.trans_in_dur = Math.max(0.1, +$('transInDur').value || 0.6);
  c.trans_out = $('transOut').value; c.trans_out_dur = Math.max(0.1, +$('transOutDur').value || 0.6);

  c.at = snapProjectTime(Math.max(0, +$('cAt').value || 0));
  if (c.kind === 'image' || c.kind === 'text') {
    c.duration = Math.max(frameDuration(), snapProjectTime(+$('cDur').value || 1));
  } else {
    const a = getAsset(c.assetId);
    const mx = a ? a.duration : 600;
    const srcFrame = frameDuration(sourceFrameRate(c));
    c.in_time = Math.max(0, Math.min(mx - srcFrame, snapSourceTime(c, +$('cIn').value || 0)));
    c.out_time = Math.max(c.in_time + srcFrame, Math.min(mx, snapSourceTime(c, +$('cOut').value || mx)));
  }
  c.text = $('tx').value; c.text_color = $('tco').value;
  const activeShape = document.querySelector('#inspShapePicker .shape-card.active')?.dataset.shape || c.text_shape || 'rounded';
  c.text_shape = activeShape; c.text_box = activeShape !== 'none';
  c.text_bg = $('tbco').value; c.text_bg_opacity = +$('tbo').value;
  c.text_size = +$('tsz').value; c.text_x = +$('tpx').value; c.text_y = +$('tpy').value;
  c.text_w = +$('twd').value; c.text_h = +$('tht').value;

  syncInspector();
  updateLayerGeometry(c);
  renderTimeline();
  updateStageAt(P.playhead);
  scheduleSave();
}

let sliderUndoSnap = null;
$('clipInsp').querySelectorAll('input,select,textarea').forEach(el => {
  el.addEventListener('focus', () => { sliderUndoSnap = snapshot(); });
  el.addEventListener('mousedown', () => { sliderUndoSnap = snapshot(); });
  el.addEventListener('input', applyInspectorToClip);
  el.addEventListener('change', () => { pushUndo(sliderUndoSnap); sliderUndoSnap = null; });
});

// Layout & FX & Transition presets
document.querySelectorAll('[data-layout]').forEach(btn => {
  btn.onclick = () => {
    const c = getClip(P.selId);
    if (!c) return;
    const prev = snapshot();
    const l = btn.dataset.layout;
    if (l === 'full') Object.assign(c, { x: 0, y: 0, w: 100, h: 100 });
    if (l === 'center') Object.assign(c, { x: 25, y: 25, w: 50, h: 50 });
    if (l === 'pip') Object.assign(c, { x: 64, y: 62, w: 32, h: 32 });
    if (l === 'logo') Object.assign(c, { x: 4, y: 5, w: 20, h: 20 });
    pushUndo(prev);
    syncInspector();
    updateLayerGeometry(c);
  };
});

document.querySelectorAll('[data-txt-preset]').forEach(btn => {
  btn.onclick = () => addTextClip(btn.dataset.txtPreset);
});

buildShapePickers();

document.querySelectorAll('#inspShapePicker .shape-card').forEach(btn => {
  btn.addEventListener('click', () => {
    const c = getClip(P.selId);
    if (!c || c.kind !== 'text') return;
    const before = snapshot();
    document.querySelectorAll('#inspShapePicker .shape-card').forEach(b => b.classList.toggle('active', b === btn));
    applyInspectorToClip();
    pushUndo(before);
    msg(`Caption shape: ${TEXT_SHAPE_LABELS[btn.dataset.shape]}.`);
  });
});

document.querySelectorAll('[data-fx-look]').forEach(btn => {
  btn.onclick = () => {
    const c = getClip(P.selId);
    if (!c || (c.kind !== 'video' && c.kind !== 'image')) { msg('Select a video or image clip first.'); return; }
    const prev = snapshot();
    c.fx_preset = btn.dataset.fxLook;
    pushUndo(prev);
    syncInspector();
    updateLayerGeometry(c);
    renderTimeline();
  };
});

document.querySelectorAll('[data-motion]').forEach(btn => {
  btn.onclick = () => {
    const c = getClip(P.selId);
    if (!c || (c.kind !== 'video' && c.kind !== 'image')) { msg('Select a video or image clip first.'); return; }
    const prev = snapshot();
    c.motion = btn.dataset.motion;
    pushUndo(prev);
    syncInspector();
    renderTimeline();
    updateStageAt(P.playhead);
  };
});

$('clearFxBtn').onclick = () => {
  const c = getClip(P.selId);
  if (!c) return;
  const prev = snapshot();
  Object.assign(c, {
    fx_preset: 'none', motion: 'none', vignette: 0, grain: 0, sharpen: 0, pixelate: 0,
    brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0
  });
  pushUndo(prev);
  syncInspector();
  updateLayerGeometry(c);
  renderTimeline();
  updateStageAt(P.playhead);
};

$('transDur').oninput = e => { $('transDurVal').textContent = (+e.target.value).toFixed(1) + 's'; };
$('transTarget').onchange = () => syncInspector();

document.querySelectorAll('#transGrid [data-trans]').forEach(btn => {
  btn.onclick = () => {
    const c = getClip(P.selId);
    if (!c) { msg('Select a clip on the timeline first.'); return; }
    const prev = snapshot();
    const t = btn.dataset.trans;
    const dur = +$('transDur').value || 0.6;
    const target = $('transTarget').value;
    const outMap = { circleopen: 'circleclose', zoomin: 'fade' };

    if (target === 'in') {
      c.trans_in = t;
      c.trans_in_dur = dur;
    } else if (target === 'out') {
      c.trans_out = outMap[t] || t;
      c.trans_out_dur = dur;
    } else if (target === 'both') {
      c.trans_in = t;
      c.trans_in_dur = dur;
      c.trans_out = outMap[t] || t;
      c.trans_out_dur = dur;
    } else if (target === 'cross') {
      const sameTrack = P.clips.filter(x => x.trackId === c.trackId && x.id !== c.id && x.at < c.at)
        .sort((a, b) => (b.at + clipDur(b)) - (a.at + clipDur(a)));
      const prevClip = sameTrack[0];
      if (!prevClip) {
        msg('No previous clip on this track to crossfade with.');
        return;
      }
      if (t === 'none') {
        c.trans_in = 'none';
      } else {
        const prevEnd = prevClip.at + clipDur(prevClip);
        const maxOv = Math.min(dur, clipDur(prevClip) * 0.48, clipDur(c) * 0.48);
        c.at = Math.max(0, Math.round((prevEnd - maxOv) * 20) / 20);
        c.trans_in = t;
        c.trans_in_dur = maxOv;
      }
    }
    pushUndo(prev);
    syncInspector();
    renderTimeline();
    updateStageAt(P.playhead, true);
  };
});

$('clearTransBtn').onclick = () => {
  const c = getClip(P.selId);
  if (!c) return;
  const prev = snapshot();
  Object.assign(c, { trans_in: 'none', trans_out: 'none', fade: 0 });
  pushUndo(prev);
  syncInspector();
  renderTimeline();
  updateStageAt(P.playhead, true);
};

function toggleCropMode() {
  P.cropMode = !P.cropMode;
  if (P.cropMode) P.frameResizeMode = false;
  syncInspector();
  syncRatioPills();
  syncFrameResizeUI();
  const c = getClip(P.selId);
  if (c) updateLayerGeometry(c);
}
$('cropModeBtn').onclick = toggleCropMode;
$('cropModeBtnSide').onclick = toggleCropMode;

$('resetCropBtn').onclick = () => {
  const c = getClip(P.selId);
  if (!c) return;
  const prev = snapshot();
  Object.assign(c, { crop_x: 0, crop_y: 0, crop_w: 100, crop_h: 100, zoom: 100 });
  pushUndo(prev);
  syncInspector();
  updateLayerGeometry(c);
};

$('rotL').onclick = () => { const c = getClip(P.selId); if (c) { const prev = snapshot(); c.rotate = (c.rotate + 270) % 360; pushUndo(prev); updateLayerGeometry(c); } };
$('rotR').onclick = () => { const c = getClip(P.selId); if (c) { const prev = snapshot(); c.rotate = (c.rotate + 90) % 360; pushUndo(prev); updateLayerGeometry(c); } };
$('fh').onclick = () => { const c = getClip(P.selId); if (c) { const prev = snapshot(); c.flip_h = !c.flip_h; pushUndo(prev); updateLayerGeometry(c); } };
$('fv').onclick = () => { const c = getClip(P.selId); if (c) { const prev = snapshot(); c.flip_v = !c.flip_v; pushUndo(prev); updateLayerGeometry(c); } };

$('jumpClipBtn').onclick = () => { const c = getClip(P.selId); if (c) { P.playhead = c.at; updateStageAt(P.playhead, true); } };
$('atPlayheadBtn').onclick = () => { const c = getClip(P.selId); if (c) { const prev = snapshot(); c.at = snapProjectTime(P.playhead); pushUndo(prev); renderTimeline(); syncInspector(); updateStageAt(P.playhead, true); } };

// Timeline Toolbar
$('addTrackBtn').onclick = () => addTrack(true);
$('addTextBtn').onclick = () => addTextClip('lower');
$('importSrtBtn').onclick = () => $('srtFile').click();
$('srtFile').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (file) await importSrt(file);
  e.target.value = '';
});
$('addTextTlBtn').onclick = () => addTextClip('lower');
$('tlZoom').oninput = e => { P.pxPerSec = +e.target.value; renderTimeline(); };
$('snapBtn').onclick = () => {
  P.snap = !P.snap;
  $('snapBtn').classList.toggle('active', P.snap);
  $('snapBtn').textContent = P.snap ? 'Snap: On' : 'Snap: Off';
};

$('splitBtn').onclick = () => {
  const c = getClip(P.selId);
  if (!c) return;
  const startFrame = secondsToFrames(c.at, P.frameRate);
  const endFrame = secondsToFrames(c.at + clipDur(c), P.frameRate);
  const splitFrame = secondsToFrames(P.playhead, P.frameRate);
  const leftFrames = splitFrame - startFrame;
  if (leftFrames <= 0 || splitFrame >= endFrame) {
    msg('Move playhead inside the selected clip to split it.');
    return;
  }
  const prev = snapshot();
  const offset = framesToSeconds(leftFrames, P.frameRate);
  P.playhead = framesToSeconds(splitFrame, P.frameRate);
  const right = makeClip({ ...c, id: newClipId(), at: P.playhead });
  if (c.kind === 'video' || c.kind === 'audio') {
    const splitSrc = snapSourceTime(c, c.in_time + offset * c.speed);
    c.out_time = splitSrc;
    right.in_time = splitSrc;
  } else {
    c.duration = offset;
    right.duration = framesToSeconds(endFrame - splitFrame, P.frameRate);
  }
  P.clips.push(right);
  pushUndo(prev);
  selectClip(right.id);
  renderAll();
};

$('dupBtn').onclick = () => {
  const c = getClip(P.selId);
  if (!c) return;
  const prev = snapshot();
  const copy = makeClip({ ...c, id: newClipId(), at: c.at + clipDur(c) });
  P.clips.push(copy);
  pushUndo(prev);
  selectClip(copy.id);
  renderAll();
};

function deleteSelected() {
  if (!P.selId) return;
  const prev = snapshot();
  P.clips = P.clips.filter(c => c.id !== P.selId);
  P.selId = P.clips[0]?.id || null;
  pushUndo(prev);
  renderAll();
}
$('delBtn').onclick = deleteSelected;

// Aspect ratio pills & Canvas controls
function syncRatioPills() {
  const cur = `${Math.round(+$('width').value) || 0}x${Math.round(+$('height').value) || 0}`;
  const buttons = [...document.querySelectorAll('#ratioPills button')];
  const presetValues = new Set(buttons.map(b => b.dataset.ratio).filter(r => r !== 'custom'));
  const customSize = !presetValues.has(cur);
  buttons.forEach(b => {
    const custom = b.dataset.ratio === 'custom';
    b.classList.toggle('active', custom
      ? (P.frameResizeMode || customSize)
      : (!P.frameResizeMode && b.dataset.ratio === cur));
  });
}

document.querySelectorAll('#ratioPills button').forEach(btn => {
  btn.onclick = () => {
    if (btn.dataset.ratio === 'custom') { setFrameResizeMode(!P.frameResizeMode); return; }
    setFrameResizeMode(false);
    P.frameViewScale = null;
    const [w, h] = btn.dataset.ratio.split('x');
    $('width').value = w; $('height').value = h;
    syncPresetSelect();
    syncRatioPills();
    renderStageLayers();
    scheduleSave();
  };
});

$('preset').onchange = e => {
  const value = e.target.value;
  if (value === 'custom') {
    if (!canvasVisible()) { syncPresetSelect(); msg('Import media first to resize the frame.'); return; }
    setFrameResizeMode(true);
    return;
  }
  setFrameResizeMode(false);
  P.frameViewScale = null;
  const [w, h] = value.split('x');
  $('width').value = w; $('height').value = h;
  syncPresetSelect();
  syncRatioPills();
  renderStageLayers();
  scheduleSave();
};
['width', 'height', 'bg'].forEach(id => $(id).addEventListener('input', () => {
  if (id !== 'bg') {
    P.frameViewScale = null;
    syncPresetSelect();
    syncRatioPills();
  }
  renderStageLayers();
  scheduleSave();
}));
window.addEventListener('resize', renderStageLayers);
syncRatioPills();

$('reset').onclick = () => {
  const prev = snapshot();
  const first = P.assets[0];
  P.clips = [];
  P.tracks = [
    { id: 1, name: 'Track 1 (Base)', muted: false, hidden: false },
    { id: 2, name: 'Track 2 (Overlay)', muted: false, hidden: false }
  ];
  P.nextTrackId = 3;
  P.playhead = 0;
  P.cropMode = false;
  P.frameResizeMode = false;
  P.frameViewScale = null;
  if (first) {
    const c = makeClip({
      assetId: first.id, kind: first.kind, name: first.name, trackId: 1, at: 0,
      in_time: 0, out_time: first.duration || 5,
      duration: first.kind === 'image' ? 5 : (first.duration || 5)
    });
    P.clips.push(c);
    P.selId = c.id;
  } else {
    P.selId = null;
  }
  pushUndo(prev);
  renderAll();
};

function renderAll() {
  renderAssets();
  renderTimeline();
  renderStageLayers();
  syncInspector();
  updateToolbarButtons();
  updateHistoryButtons();
  updateCaptionCount();
}

// --- Shared rooms: autosave + live sync ---
function defaultTracks() {
  return [
    { id: 1, name: 'Track 1 (Base)', muted: false, hidden: false },
    { id: 2, name: 'Track 2 (Overlay)', muted: false, hidden: false }
  ];
}

function projectState(p) {
  const legacyRate = Number.isInteger(p?.fps) ? { num: p.fps, den: 1 } : DEFAULT_FRAME_RATE;
  return {
    assets: (p?.assets || []).map(({ thumb, room, ...a }) => a),
    tracks: (p?.tracks || []).map(t => ({ ...t })),
    clips: (p?.clips || []).map(c => ({ ...c })),
    nextTrackId: p?.nextTrackId || 1,
    nextClipId: p?.nextClipId || 1,
    frameRate: normalizeFrameRate(p?.frameRate || p?.frame_rate || legacyRate),
    captionStyle: normalizeCaptionStyle(p?.captionStyle),
    canvas: {
      width: (p?.canvas?.width ?? 0) | 0,
      height: (p?.canvas?.height ?? 0) | 0,
      bg: p?.canvas?.bg || '#000000'
    }
  };
}

function collectProject() {
  return projectState({
    frameRate: P.frameRate,
    assets: P.assets,
    tracks: P.tracks,
    clips: P.clips,
    nextTrackId: P.nextTrackId,
    nextClipId: P.nextClipId,
    captionStyle: P.captionStyle,
    canvas: {
      width: +$('width').value | 0,
      height: +$('height').value | 0,
      bg: $('bg').value
    }
  });
}

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function mergeById(baseArr, localArr, remoteArr) {
  const base = new Map((baseArr || []).map(x => [x.id, x]));
  const local = new Map((localArr || []).map(x => [x.id, x]));
  const out = [];
  for (const r of remoteArr || []) {
    const l = local.get(r.id);
    const b = base.get(r.id);
    if (b && !l) continue;                  // deleted locally
    if (b && l && !sameJson(l, b)) out.push(l); // local edit wins
    else out.push(r);
  }
  for (const l of localArr || []) {
    if (!base.has(l.id)) out.push(l);       // added locally
  }
  return out;
}

function mergeAssets(localAssets, remoteAssets) {
  const seen = new Set();
  const out = [];
  for (const a of [...(remoteAssets || []), ...(localAssets || [])]) {
    if (!seen.has(a.id)) { seen.add(a.id); out.push(a); }
  }
  return out;
}

function mergeProjects(base, local, remote) {
  return {
    assets: mergeAssets(local.assets, remote.assets),
    tracks: mergeById(base.tracks, local.tracks, remote.tracks),
    clips: mergeById(base.clips, local.clips, remote.clips),
    nextTrackId: Math.max(local.nextTrackId || 0, remote.nextTrackId || 0),
    nextClipId: Math.max(local.nextClipId || 0, remote.nextClipId || 0),
    frameRate: sameJson(local.frameRate, base.frameRate) ? remote.frameRate : local.frameRate,
    captionStyle: sameJson(local.captionStyle, base.captionStyle) ? remote.captionStyle : local.captionStyle,
    canvas: sameJson(local.canvas, base.canvas) ? remote.canvas : local.canvas
  };
}

function stopPlayback() {
  if (!P.playing) return;
  P.playing = false;
  cancelAnimationFrame(rafId);
  $('playBtn').textContent = 'Play';
}

function resetMediaPool() {
  for (const entry of mediaPool.values()) {
    if (entry.el && entry.el.pause) entry.el.pause();
    if (entry.el && entry.el.remove) entry.el.remove();
    if (entry.layerEl) entry.layerEl.remove();
  }
  mediaPool.clear();
}

function applyProject(proj) {
  stopPlayback();
  resetMediaPool();
  const oldThumbs = new Map(P.assets.filter(a => a.thumb).map(a => [a.id, a.thumb]));
  P.assets = (proj.assets || []).map(a => ({ ...a, thumb: a.thumb || oldThumbs.get(a.id) }));
  P.frameRate = normalizeFrameRate(proj.frameRate || proj.frame_rate || (Number.isInteger(proj.fps) ? { num: proj.fps, den: 1 } : DEFAULT_FRAME_RATE));
  $('frameRate').value = `${P.frameRate.num}/${P.frameRate.den}`;
  P.tracks = (proj.tracks && proj.tracks.length) ? proj.tracks.map(t => ({ ...t })) : defaultTracks();
  P.clips = (proj.clips || []).map(c => normalizeTextClip({ ...c }));
  const firstCaption = P.clips.find(isCaptionClip);
  P.captionStyle = proj.captionStyle
    ? normalizeCaptionStyle(proj.captionStyle)
    : (firstCaption ? captionStyleFromClip(firstCaption) : normalizeCaptionStyle());
  P.nextTrackId = Math.max(proj.nextTrackId || 3, ...P.tracks.map(t => +t.id || 0), 3);
  P.nextClipId = Math.max(proj.nextClipId || 1, 1);
  const cv = proj.canvas || {};
  $('width').value = cv.width || 0;
  $('height').value = cv.height || 0;
  $('bg').value = cv.bg || '#000000';
  syncPresetSelect();
  P.frameViewScale = null;
  if (!canvasVisible()) P.frameResizeMode = false;
  P.rev = proj.rev || P.rev || 0;
  if (!P.clips.some(c => c.id === P.selId)) { P.selId = null; P.cropMode = false; }
  P.playhead = Math.max(0, Math.min(P.playhead, totalDur()));
  undoStack.length = 0;
  redoStack.length = 0;
  updateHistoryButtons();
  for (const a of P.assets) if (a.kind === 'video' && !a.thumb) generateVideoThumb(a);
  syncRatioPills();
  syncCaptionPanel();
  updateRoomUI();
}

function roomShareUrl(rid) {
  return location.origin + location.pathname + '?room=' + encodeURIComponent(rid);
}

function setRoomInUrl(rid) {
  const u = new URL(location.href);
  if (rid) u.searchParams.set('room', rid);
  else u.searchParams.delete('room');
  history.replaceState(null, '', u.toString());
}

function setSyncState(text, isError = false) {
  const el = $('syncState');
  if (!el) return;
  el.hidden = !P.room;
  el.textContent = text || '';
  el.classList.toggle('err', !!isError);
}

function updateRoomUI() {
  const btn = $('roomBtn');
  if (btn) {
    btn.hidden = !P.room;
    if (P.room) {
      btn.textContent = 'Room · ' + P.room;
      btn.title = 'Copy the room link. Anyone with it can edit.';
    }
  }
  setSyncState(P.room ? ($('syncState').textContent || 'Saved') : '');
  $('fname').textContent = P.assets.length
    ? `${P.assets.length} asset${P.assets.length > 1 ? 's' : ''}`
    : 'Local Studio';
}

function scheduleSave(delay = 700) {
  if (!P.room || !roomReady) return;
  clearTimeout(saveTimer);
  setSyncState('Unsaved');
  saveTimer = setTimeout(saveNow, delay);
}

async function saveNow() {
  saveTimer = null;
  if (!P.room || !roomReady) return;
  if (saving) { saveQueued = true; return; }
  const project = collectProject();
  const json = JSON.stringify(project);
  if (lastSyncedJson === json) { setSyncState('Saved'); flushPendingRemote(); return; }
  saving = true;
  setSyncState('Saving…');
  let retry = false;
  let retryDelay = 400;
  try {
    const res = await fetch(`/api/room/${P.room}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rev: P.rev, project })
    });
    if (res.status === 409) {
      const detail = (await res.json()).detail || {};
      const remote = detail.project;
      if (!remote) throw new Error('Save conflict');
      const remoteState = projectState(remote);
      const base = lastSyncedProject || remoteState;
      const merged = mergeProjects(base, collectProject(), remoteState);
      P.rev = detail.rev ?? remote.rev ?? P.rev;
      lastSyncedProject = remoteState;
      lastSyncedJson = JSON.stringify(remoteState);
      applyProject({ ...merged, rev: P.rev });
      renderAll();
      setSyncState('Merged — saving…');
      retry = true;
    } else if (!res.ok) {
      if (res.status === 404) {
        roomReady = false;
        roomSyncStarted = false;
        setSyncState('Room deleted', true);
        return;
      }
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Save failed');
    } else {
      const j = await res.json();
      P.rev = j.rev;
      lastSyncedProject = JSON.parse(JSON.stringify(project));
      lastSyncedJson = JSON.stringify(project);
      setSyncState('Saved');
    }
  } catch (e) {
    retry = true;
    retryDelay = 3000;
    setSyncState('Offline — retrying', true);
  } finally {
    saving = false;
    if (retry || saveQueued) {
      saveQueued = false;
      scheduleSave(retryDelay);
    } else {
      flushPendingRemote();
    }
  }
}

async function fetchRoomProject(rid) {
  const res = await fetch(`/api/room/${rid}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status === 404 ? 'Room not found' : 'Could not load room');
  return res.json();
}

function isBusyEditing() {
  if (busyMouse) return true;
  const ae = document.activeElement;
  return !!ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName);
}

function handleRemoteProject(remote) {
  if (!P.room || !remote || (remote.rev || 0) <= P.rev) return;
  if (isBusyEditing() || saving || saveTimer) { remotePending = remote; return; }
  const remoteState = projectState(remote);
  if (sameJson(remoteState, collectProject())) {
    // Our own save echoed back through the live stream: just record its revision.
    P.rev = remote.rev;
    lastSyncedProject = remoteState;
    lastSyncedJson = JSON.stringify(remoteState);
    setSyncState('Saved');
    return;
  }
  applyRemoteProject(remote);
}

function applyRemoteProject(remote) {
  if (!P.room || (remote.rev || 0) <= P.rev) return;
  const remoteState = projectState(remote);
  const base = lastSyncedProject;
  const local = collectProject();
  const dirty = !base || !sameJson(local, base);
  const next = dirty ? mergeProjects(base || remoteState, local, remoteState) : remoteState;
  P.rev = remote.rev;
  lastSyncedProject = remoteState;
  lastSyncedJson = JSON.stringify(remoteState);
  applyProject({ ...next, rev: remote.rev });
  renderAll();
  if (!sameJson(next, remoteState)) {
    setSyncState('Merged — saving…');
    scheduleSave(150);
  } else {
    setSyncState('Saved');
  }
}

function flushPendingRemote() {
  if (!remotePending || saving || isBusyEditing()) return;
  const remote = remotePending;
  remotePending = null;
  applyRemoteProject(remote);
}

function startRoomSync() {
  if (!P.room || roomSyncStarted) return;
  roomSyncStarted = true;
  updateRoomUI();
  setSyncState('Saved');
  (async () => {
    while (roomSyncStarted && P.room) {
      const rid = P.room;
      try {
        const res = await fetch(`/api/room/${rid}/wait?rev=${P.rev}&timeout=20`, { cache: 'no-store' });
        if (res.status === 404) {
          roomReady = false;
          roomSyncStarted = false;
          setSyncState('Room deleted', true);
          return;
        }
        if (!res.ok) throw new Error('Room wait failed');
        const j = await res.json();
        if (j.changed && P.room === rid) {
          handleRemoteProject(await fetchRoomProject(rid));
          // If a save or an interaction is still pending, avoid hammering the server.
          if (P.rev < j.rev) await new Promise(r => setTimeout(r, 800));
        }
      } catch (e) {
        if (!roomSyncStarted || P.room !== rid) break;
        setSyncState('Reconnecting…', true);
        await new Promise(r => setTimeout(r, 2500));
      }
    }
  })();
}

async function initRoom() {
  updateRoomUI();
  if (!P.room) { renderAll(); return; }
  setSyncState('Loading…');
  try {
    const remote = await fetchRoomProject(P.room);
    lastSyncedProject = projectState(remote);
    lastSyncedJson = JSON.stringify(lastSyncedProject);
    P.rev = remote.rev || 0;
    applyProject(remote);
    roomReady = true;
    renderAll();
    setSyncState('Saved');
    startRoomSync();
    msg('Room ' + P.room + ' loaded');
  } catch (e) {
    if (e.message === 'Room not found') {
      roomReady = false;
      P.room = null;
      P.rev = 0;
      setRoomInUrl(null);
      updateRoomUI();
      renderAll();
      msg('Room not found — starting a new project.');
      return;
    }
    setSyncState('Offline — retrying', true);
    msg('Room unavailable — retrying…');
    setTimeout(() => { if (P.room) initRoom(); }, 3000);
  }
}

$('roomBtn').onclick = async () => {
  if (!P.room) return;
  const url = roomShareUrl(P.room);
  try {
    await navigator.clipboard.writeText(url);
    msg('Room link copied. Anyone with it can edit.');
  } catch {
    window.prompt('Copy this room link:', url);
  }
};

document.addEventListener('mousedown', () => { busyMouse = true; }, true);
window.addEventListener('mouseup', () => { busyMouse = false; setTimeout(flushPendingRemote, 40); }, true);
document.addEventListener('focusout', () => setTimeout(flushPendingRemote, 80), true);
window.addEventListener('blur', () => { busyMouse = false; flushPendingRemote(); });

// Upload handling
async function loadFiles(fileList) {
  const files = [...fileList].filter(Boolean);
  if (!files.length) return;
  for (const f of files) {
    msg('Uploading ' + f.name + '…');
    const fd = new FormData();
    fd.append('file', f);
    if (P.room) fd.append('room', P.room);
    try {
      const r = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!r.ok) throw new Error((await r.json()).detail);
      const m = await r.json();
      if (!P.room && m.room) {
        P.room = m.room;
        P.rev = m.rev || 1;
        lastSyncedProject = null;
        lastSyncedJson = null;
        roomReady = true;
        setRoomInUrl(P.room);
        startRoomSync();
      }
      P.assets.push(m);
      updateRoomUI();
      if (m.kind === 'video') generateVideoThumb(m);
      if (P.clips.length === 0) {
        addAssetClip(m, 'base');
      } else {
        renderAssets();
        layoutCanvas();
      }
      if (P.room) scheduleSave(150);
      msg('Loaded ' + m.name);
    } catch (e) {
      msg('Upload failed: ' + e.message);
    }
  }
}

$('pick').onclick = () => $('file').click();
$('addAssetBtn').onclick = () => $('file').click();
$('file').onchange = e => { loadFiles(e.target.files); e.target.value = ''; };

['dragover', 'dragenter'].forEach(ev => document.addEventListener(ev, x => {
  if (x.dataTransfer?.types?.includes('Files')) { x.preventDefault(); $('drop').classList.add('over'); }
}));
['dragleave', 'drop'].forEach(() => $('drop').classList.remove('over'));
document.addEventListener('drop', x => {
  if (x.dataTransfer?.files?.length) { x.preventDefault(); loadFiles(x.dataTransfer.files); }
});

fetch('/api/health').then(r => r.json()).then(h => {
  $('health').textContent = h.ffmpeg
    ? 'FFmpeg ready · Encoder: ' + h.encoder
    : 'FFmpeg NOT found. Install it and restart.';
});

// Export
$('export').onclick = async () => {
  if (!P.clips.length) return;
  if (P.playing) togglePlay();
  const trackOrder = new Map(P.tracks.map((t, i) => [t.id, i]));
  const body = {
    width: +$('width').value | 0,
    height: +$('height').value | 0,
    bg: $('bg').value,
    frameRate: normalizeFrameRate(P.frameRate),
    format: $('fmt').value,
    quality: $('qual').value,
    lossless_trim: $('ll').checked,
    tracks_muted: P.tracks.map((t, i) => t.muted ? i : -1).filter(i => i >= 0),
    tracks_hidden: P.tracks.map((t, i) => t.hidden ? i : -1).filter(i => i >= 0),
    clips: P.clips.map(c => ({
      id: c.id,
      asset_id: c.assetId,
      kind: c.kind,
      track: trackOrder.get(c.trackId) ?? 0,
      at: c.at,
      in_time: c.in_time,
      out_time: c.out_time,
      duration: c.duration,
      x: c.x, y: c.y, w: c.w, h: c.h,
      fit: c.fit,
      opacity: c.opacity,
      crop_x: c.crop_x, crop_y: c.crop_y, crop_w: c.crop_w, crop_h: c.crop_h, zoom: c.zoom,
      rotate: c.rotate, flip_h: c.flip_h, flip_v: c.flip_v,
      brightness: c.brightness, contrast: c.contrast, saturation: c.saturation,
      hue: c.hue, blur: c.blur, fade: c.fade,
      fx_preset: c.fx_preset, vignette: c.vignette, grain: c.grain, sharpen: c.sharpen, pixelate: c.pixelate,
      motion: c.motion, trans_in: c.trans_in, trans_in_dur: c.trans_in_dur,
      trans_out: c.trans_out, trans_out_dur: c.trans_out_dur,
      custom_motion: c.custom_motion,
      speed: c.speed, volume: c.volume, mute: c.mute,
      text: c.text, text_size: c.text_size, text_color: c.text_color,
      text_x: c.text_x, text_y: c.text_y, text_box: c.text_box,
      text_w: c.text_w, text_h: c.text_h, text_shape: c.text_shape,
      text_bg: c.text_bg, text_bg_opacity: c.text_bg_opacity
    }))
  };

  $('export').disabled = true;
  $('dlLink').hidden = true;
  $('exportStatus').hidden = false;
  $('exportStatus').textContent = 'Exporting…';
  $('prog').hidden = false;
  $('prog').value = 0;

  try {
    const res = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error((await res.json()).detail || 'Export error');
    const { job } = await res.json();
    const timer = setInterval(async () => {
      const j = await (await fetch('/api/job/' + job)).json();
      $('prog').value = j.progress || 0;
      $('exportStatus').textContent = Math.round((j.progress || 0) * 100) + '%';
      if (j.status === 'done') {
        clearInterval(timer);
        $('prog').hidden = true;
        $('exportStatus').hidden = true;
        $('export').disabled = false;
        $('dlLink').href = `/api/download/${job}`;
        $('dlLink').hidden = false;
        msg('Export done' + (j.mode === 'copy' ? ' (instant copy).' : '.'));
      }
      if (j.status === 'error') {
        clearInterval(timer);
        $('prog').hidden = true;
        $('exportStatus').hidden = true;
        $('export').disabled = false;
        msg('Export failed: ' + j.error);
      }
    }, 500);
  } catch (e) {
    $('prog').hidden = true;
    $('exportStatus').hidden = true;
    $('export').disabled = false;
    msg('Export failed: ' + e.message);
  }
};

// Context menu: actions are built from the clicked editor object.
const contextMenu = $('contextMenu');
let contextReturnFocus = null;
function closeContextMenu(restoreFocus = false) {
  if (contextMenu.hidden) return;
  contextMenu.hidden = true;
  contextMenu.classList.remove('mobile-sheet');
  if (restoreFocus && contextReturnFocus?.isConnected) contextReturnFocus.focus({ preventScroll: true });
}

function openContextMenu(e, forcedTarget = null) {
  const target = forcedTarget || e.target;
  if (target.closest('#contextMenu')) return;
  if (target.closest('input,textarea,select,[contenteditable="true"]')) return;
  const clipEl = target.closest('.clip-block, .layer[data-cid]');
  const clip = clipEl ? getClip(clipEl.dataset.clipId || clipEl.dataset.cid) : null;
  const assetEl = target.closest('.asset-card');
  const asset = assetEl ? getAsset(assetEl.dataset.assetId) : null;
  const trackEl = target.closest('.tl-track-hdr');
  const track = trackEl ? getTrack(+trackEl.dataset.trackId) : null;
  const lane = target.closest('.tl-lane');
  const canvas = target.closest('#canvas');
  if (!clip && !asset && !track && !lane && !canvas) return;
  e.preventDefault();
  contextReturnFocus = document.activeElement;

  if (clip && P.selId !== clip.id) selectClip(clip.id);
  const items = [];
  const add = (label, icon, run, cls = '') => items.push({ label, icon, run, cls });
  const sep = () => items.push(null);
  if (clip) {
    const clipEnd = clip.at + clipDur(clip);
    add('Select clip', '◉', () => selectClip(clip.id));
    add('Move playhead to start', '↦', () => { P.playhead = clip.at; updateStageAt(P.playhead, true); });
    add('Duplicate clip', '▣', () => $('dupBtn').click());
    if (P.playhead > clip.at + 0.05 && P.playhead < clipEnd - 0.05) add('Split at playhead', '✂', () => $('splitBtn').click());
    if (clip.kind === 'image') add('Edit custom animation', '⌁', () => {
      setInspectorTab('animation');
      if (P.motionEditId !== clip.id) $('motionEditBtn').click();
      else $('motionEditBtn').focus();
    });
    if (clip.kind === 'video' || clip.kind === 'audio') add(clip.mute ? 'Unmute clip' : 'Mute clip', clip.mute ? '◖' : '◗', () => {
      const before = snapshot(); clip.mute = !clip.mute; pushUndo(before); syncInspector(); updateStageAt(P.playhead); renderTimeline();
    });
    sep();
    add('Delete clip', '⌫', () => deleteSelected(), 'danger');
  } else if (asset) {
    items.push({ heading: asset.name });
    add(asset.kind === 'audio' ? 'Add to timeline' : 'Add to base track', '+', () => addAssetClip(asset, 'base'));
    if (asset.kind !== 'audio') add('Add as overlay', '▧', () => addAssetClip(asset, 'overlay'));
  } else if (track) {
    items.push({ heading: track.name });
    add(track.muted ? 'Unmute track' : 'Mute track', '◖', () => { track.muted = !track.muted; renderTimeline(); updateStageAt(P.playhead); scheduleSave(); });
    add(track.hidden ? 'Show track' : 'Hide track', track.hidden ? '◉' : '⊘', () => { track.hidden = !track.hidden; renderTimeline(); updateStageAt(P.playhead); scheduleSave(); });
    add('Add text here', 'T', () => addTextClip('lower', { trackId: track.id, at: P.playhead }));
    add('Add track', '+', () => addTrack(true));
    if (P.tracks.length > 1) { sep(); add('Remove track', '⌫', () => removeTrack(track.id), 'danger'); }
  } else if (lane) {
    const laneRect = lane.getBoundingClientRect();
    const at = Math.max(0, Math.round((e.clientX - laneRect.left) / P.pxPerSec * 10) / 10);
    const trackId = +lane.dataset.trackId;
    add(`Add text at ${at.toFixed(1)}s`, 'T', () => addTextClip('lower', { trackId, at }));
    add('Add track', '+', () => addTrack(true));
  } else if (canvas) {
    add('Add text overlay', 'T', () => addTextClip('lower'));
    if (P.selId) add('Select current clip', '◉', () => selectClip(P.selId));
  }

  contextMenu.replaceChildren();
  for (const item of items) {
    if (!item) { const hr = document.createElement('div'); hr.className = 'menu-sep'; contextMenu.appendChild(hr); continue; }
    if (item.heading) { const heading = document.createElement('div'); heading.className = 'menu-heading'; heading.textContent = item.heading; contextMenu.appendChild(heading); continue; }
    const button = document.createElement('button');
    button.type = 'button'; button.role = 'menuitem';
    if (item.cls) button.classList.add(item.cls);
    const icon = document.createElement('span'); icon.className = 'menu-icon'; icon.textContent = item.icon;
    const label = document.createElement('span'); label.textContent = item.label;
    button.append(icon, label);
    button.onclick = () => { closeContextMenu(); item.run(); };
    contextMenu.appendChild(button);
  }
  if (!items.length) return;
  contextMenu.hidden = false;
  const mobile = matchMedia('(max-width: 520px)').matches;
  contextMenu.classList.toggle('mobile-sheet', mobile);
  if (mobile) {
    contextMenu.style.removeProperty('left'); contextMenu.style.removeProperty('top');
  } else {
    const x = Math.max(8, Math.min(e.clientX, innerWidth - Math.min(250, innerWidth - 16) - 8));
    contextMenu.style.left = `${x}px`; contextMenu.style.top = '8px';
    const h = contextMenu.getBoundingClientRect().height;
    contextMenu.style.top = `${Math.max(8, Math.min(e.clientY, innerHeight - h - 8))}px`;
  }
  contextMenu.querySelector('button')?.focus({ preventScroll: true });
}

document.addEventListener('contextmenu', e => openContextMenu(e));
document.addEventListener('pointerdown', e => { if (!contextMenu.contains(e.target)) closeContextMenu(); });
document.addEventListener('keydown', e => {
  if (contextMenu.hidden) {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      const clip = getClip(P.selId);
      const target = clip ? document.querySelector(`[data-clip-id="${CSS.escape(clip.id)}"]`) : document.activeElement;
      if (target) {
        e.preventDefault();
        const rect = target.getBoundingClientRect();
        openContextMenu({ preventDefault() {}, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }, target);
      }
    }
    return;
  }
  const buttons = [...contextMenu.querySelectorAll('button:not(:disabled)')];
  const i = buttons.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); closeContextMenu(true); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); buttons[(i + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
  } else if (e.key === 'Home') { e.preventDefault(); buttons[0]?.focus(); }
  else if (e.key === 'End') { e.preventDefault(); buttons.at(-1)?.focus(); }
});

const libraryDialog = $('libraryDialog');
function libraryEmpty(text) {
  const el = document.createElement('div'); el.className = 'library-empty'; el.textContent = text; return el;
}
function libraryCardBody(title, detail, actions) {
  const body = document.createElement('div'); body.className = 'library-card-body';
  const name = document.createElement('div'); name.className = 'library-card-title'; name.textContent = title;
  const meta = document.createElement('div'); meta.className = 'library-card-meta'; meta.textContent = detail;
  const buttons = document.createElement('div'); buttons.className = 'library-card-actions';
  for (const action of actions) {
    const b = document.createElement('button'); b.type = 'button'; b.className = action.className || 'sm'; b.textContent = action.label; b.onclick = action.run; buttons.appendChild(b);
  }
  body.append(name, meta, buttons); return body;
}

async function refreshLibrary() {
  $('libraryStatus').textContent = 'Loading library…';
  $('projectList').replaceChildren(); $('exportList').replaceChildren();
  try {
    const res = await fetch('/api/library', { cache: 'no-store' });
    if (!res.ok) throw new Error('Could not load library');
    const data = await res.json();
    $('libraryStatus').textContent = `${data.projects.length} project${data.projects.length === 1 ? '' : 's'} · ${data.exports.length} export${data.exports.length === 1 ? '' : 's'}`;
    if (!data.projects.length) $('projectList').appendChild(libraryEmpty('No saved projects yet. Import media to start a project.'));
    for (const project of data.projects) {
      const card = document.createElement('article'); card.className = 'library-card';
      if (project.preview) {
        const img = document.createElement('img'); img.className = 'library-preview'; img.src = project.preview; img.alt = `Preview of ${project.name}`;
        img.onerror = () => { const empty = document.createElement('div'); empty.className = 'library-preview placeholder'; empty.textContent = 'Preview unavailable'; img.replaceWith(empty); };
        card.appendChild(img);
      } else {
        const empty = document.createElement('div'); empty.className = 'library-preview placeholder'; empty.textContent = 'No visual preview'; card.appendChild(empty);
      }
      const date = new Date(project.updated * 1000).toLocaleString();
      card.appendChild(libraryCardBody(project.name, `${project.clips} clips · ${project.assets} assets · ${date}`, [
        { label: 'Continue editing', run: () => openLibraryProject(project.id) },
        { label: 'Delete', className: 'sm delete-project', run: () => deleteLibraryProject(project) }
      ]));
      $('projectList').appendChild(card);
    }
    if (!data.exports.length) $('exportList').appendChild(libraryEmpty('No completed exports yet.'));
    for (const output of data.exports) {
      const card = document.createElement('article'); card.className = 'library-card';
      const video = document.createElement('video'); video.className = 'export-preview'; video.src = output.url; video.controls = true; video.preload = 'metadata';
      video.setAttribute('aria-label', `Preview ${output.name}`); card.appendChild(video);
      const size = output.bytes < 1024 * 1024 ? `${(output.bytes / 1024).toFixed(0)} KB` : `${(output.bytes / (1024 * 1024)).toFixed(1)} MB`;
      const date = new Date(output.updated * 1000).toLocaleString();
      card.appendChild(libraryCardBody(output.name, `${size} · ${date}`, [
        { label: 'Download', run: () => { const a = document.createElement('a'); a.href = output.url; a.download = output.name; a.click(); } },
        { label: 'Delete', className: 'sm delete-export', run: () => deleteLibraryExport(output) }
      ]));
      $('exportList').appendChild(card);
    }
  } catch (err) {
    $('libraryStatus').textContent = err.message;
    $('projectList').appendChild(libraryEmpty('Library could not be loaded. Check that Cutroom is connected.'));
  }
}

async function openLibraryProject(id) {
  if (P.room && roomReady) {
    clearTimeout(saveTimer); saveTimer = null;
    await saveNow();
    let attempts = 0;
    while ((saving || saveQueued || saveTimer) && attempts++ < 120) await new Promise(resolve => setTimeout(resolve, 100));
    if (JSON.stringify(collectProject()) !== lastSyncedJson) {
      $('libraryStatus').textContent = 'Could not switch projects because the current project has unsaved changes. Check the room connection and try again.';
      return;
    }
  } else if (!P.room && (P.clips.length || P.assets.length) && !window.confirm('Open this saved project? Your current unsaved project will be replaced.')) return;
  try {
    $('libraryStatus').textContent = 'Opening project…';
    const remote = await fetchRoomProject(id);
    roomSyncStarted = false; roomReady = false; remotePending = null;
    P.room = id; P.rev = remote.rev || 0; P.selId = null; P.playhead = 0; P.motionEditId = null;
    setRoomInUrl(id);
    lastSyncedProject = projectState(remote);
    lastSyncedJson = JSON.stringify(lastSyncedProject);
    applyProject(remote); renderAll();
    roomReady = true; startRoomSync();
    libraryDialog.close(); msg(`Project ${id} opened`);
  } catch (err) {
    $('libraryStatus').textContent = `Could not open project: ${err.message}`;
  }
}

async function deleteLibraryProject(project) {
  if (!window.confirm(`Delete “${project.name}” and its uploaded media? This cannot be undone.`)) return;
  try {
    const res = await fetch(`/api/room/${encodeURIComponent(project.id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Could not delete project');
    if (P.room === project.id) {
      clearTimeout(saveTimer); saveTimer = null;
      roomSyncStarted = false; roomReady = false; P.room = null; P.rev = 0; P.selId = null; P.motionEditId = null;
      remotePending = null; lastSyncedProject = null; lastSyncedJson = null;
      setRoomInUrl(null);
      applyProject({ assets: [], tracks: defaultTracks(), clips: [], canvas: {} }); renderAll();
    }
    await refreshLibrary();
  } catch (err) { $('libraryStatus').textContent = err.message; }
}

async function deleteLibraryExport(output) {
  if (!window.confirm(`Delete exported video “${output.name}”? This cannot be undone.`)) return;
  try {
    const res = await fetch(`/api/library/exports/${encodeURIComponent(output.id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Could not delete export');
    await refreshLibrary();
  } catch (err) { $('libraryStatus').textContent = err.message; }
}

$('libraryBtn').onclick = () => { libraryDialog.showModal(); refreshLibrary(); };
$('libraryRefresh').onclick = refreshLibrary;
$('libraryClose').onclick = () => libraryDialog.close();
libraryDialog.addEventListener('click', e => { if (e.target === libraryDialog) libraryDialog.close(); });

initCaptionPanelBindings();
renderTimeline();
initRoom();
