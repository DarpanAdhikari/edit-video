# Cutroom implementation flow

Scope for this roadmap is limited to Milestone 1 (Core Editing Improvements)
and Milestone 2 (Green Screen and Compositing). Milestone 2 starts only after
the Milestone 1 timeline and rendering foundation is in place.

## Current architecture

### Project and clip data

- A saved project is `workspace/rooms/<room-id>/project.json`. Room revisions
  are updated through optimistic revision checks in `PUT /api/room/{rid}`.
- The project stores assets, ordered tracks, clips, canvas settings, and ID
  counters. A rational project `frameRate` (`num` / `den`) is now persisted;
  older projects without it load as 30/1.
- Clip positions, source in/out points, and durations are currently floating
  point seconds: `at`, `in_time`, `out_time`, and `duration`. Frontend editing
  currently rounds many drag operations to 0.05 seconds and playhead stepping
  to 0.1 seconds. Frame-based edits are a later Milestone 1 step.
- Clip undo/redo snapshots JSON-copy tracks and clips. Canvas settings and
  project frame rate are currently outside the undo snapshot.

### Frame-rate and media metadata

- Timeline output previously used an integer 30 fps value in the export
  request. The backend clamped that value to 15–60 fps.
- Upload inspection uses FFprobe for stream types, duration, dimensions,
  rotation, and audio presence. It now also records video `avg_frame_rate`
  (falling back to `r_frame_rate`) and video/audio stream `time_base` as
  reduced rational values.
- `timeline_time.py` provides rational-rate normalization and shared
  frame/time conversion helpers. The browser has matching helpers for future
  playhead, trim, and split operations.

### API, preview, and export

- FastAPI routes include health, upload, room load/save/long-poll, asset
  delivery, and asynchronous export job status/download. The Library routes
  list and manage saved rooms and completed exports.
- Browser preview uses HTML video/audio/image elements and positions them from
  the timeline's seconds-based state in `static/app.js`.
- `build_timeline_cmd` in `app.py` builds one FFmpeg `filter_complex` graph
  for tracks, clip timing, transforms, effects, transitions, and audio mix.
  Export now accepts the project's rational frame rate and uses it in the
  generated filter graph.
- Video exports run in background threads and report status/progress through
  `/api/job/{job_id}`. Other analysis jobs do not exist yet.

## Implementation sequence

### Milestone 1 — Core Editing Improvements

1. **Frame-rate foundation** — persist a rational project rate, inspect source
   rate/timebase, and use tested frame/time conversion helpers. This is the
   first implementation slice.
2. **Frame-accurate editing** — move playhead, trim, move, and split on integer
   frame positions; display frame/timecode; add keyboard navigation.
3. **Timeline media analysis** — add cached asynchronous video thumbnails and
   audio waveform analysis, with zoom-aware rendering.
4. **Scene tools** — add background scene detection, review/selection UI, and
   a single undoable confirmed split operation.
5. **Freeze frame** — extract a still at the playhead into generated asset
   storage and define audio continuation behavior.
6. **Timeline usability** — finish zoom/scroll/snap/markers, track locking,
   visibility/mute behavior, duplication, and ripple delete.

### Milestone 2 — Green Screen and Compositing

1. Define and validate a versioned, non-destructive effects model and render
   graph; centralize graph-to-FFmpeg generation.
2. Add chroma key with preserved alpha, matte/transparent preview modes, and
   persisted controls.
3. Add image/video/solid backgrounds and consistent track-order compositing.
4. Add rectangle and ellipse masks first, followed by polygon and freehand
   masks; keep mask coordinates normalized and undoable.
5. Add defined transform ordering and initial blend modes.
6. Compare preview and export at selected frames, then address timing, alpha,
   and filter-order mismatches.

Each slow operation in these milestones uses a background job with an ID,
status, progress when available, result, and readable error. Generated media
is stored separately from originals and cached by source identity and
generation settings.

## Current implementation boundary

The current code change establishes rational frame-rate metadata and
conversion helpers only. It does not yet change clip storage from seconds to
frames or add frame stepping, thumbnails, waveforms, scene detection,
freeze-frame creation, or Milestone 2 effects. Those changes should build on
this foundation in the sequence above.
