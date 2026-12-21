import struct
import tempfile
import unicodedata
import unittest
from pathlib import Path
from unittest.mock import patch

import app


class CaptionShapeTests(unittest.TestCase):
    def test_legacy_text_box_maps_to_shape(self):
        on = app.TimelineClip(kind="text", text="hello", text_box=True)
        off = app.TimelineClip(kind="text", text="hello", text_box=False)
        explicit = app.TimelineClip(kind="text", text="hello", text_box=True, text_shape="pill")
        self.assertEqual(app.caption_shape_name(on), "rounded")
        self.assertEqual(app.caption_shape_name(off), "none")
        self.assertEqual(app.caption_shape_name(explicit), "pill")

    def test_wrap_caption_text_respects_box_width(self):
        text = "Hello world, this caption line should wrap inside the box"
        max_width = 180.0
        wrapped = app.wrap_caption_text(text, max_width, 24)
        self.assertIn("\n", wrapped)
        for line in wrapped.splitlines():
            self.assertLessEqual(app.measure_text_px(line, 24), max_width + 0.5)

    def test_text_clusters_do_not_split_devanagari_marks(self):
        word = "अन्तर्राष्ट्रिय"
        clusters = app._text_clusters(word)
        self.assertEqual("".join(clusters), word)
        for cluster in clusters:
            self.assertFalse(unicodedata.category(cluster[0]).startswith("M"))

    def test_fit_caption_text_shrinks_for_small_box(self):
        text = "A long caption that needs several lines inside a small box"
        wrapped, font_size = app.fit_caption_text(text, 120.0, 50.0, 32)
        self.assertLess(font_size, 32)
        lines = wrapped.count("\n") + 1
        self.assertLessEqual(lines * font_size * 1.28, 50.0)

    def test_write_caption_shape_png_for_all_shapes(self):
        base = dict(kind="text", text="Caption", text_size=5, text_w=60, text_h=14,
                    text_x=50, text_y=80, text_bg="#224466", text_bg_opacity=70)
        with tempfile.TemporaryDirectory() as td:
            for shape in sorted(app.TEXT_SHAPES):
                c = app.TimelineClip(text_shape=shape, **base)
                out = Path(td) / f"{shape}.png"
                pos = app.write_caption_shape(out, 640, 360, c)
                if shape == "none":
                    self.assertIsNone(pos)
                    self.assertFalse(out.exists())
                    continue
                self.assertIsNotNone(pos)
                self.assertEqual(len(pos), 2)
                data = out.read_bytes()
                self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
                width, height = struct.unpack(">II", data[16:24])
                self.assertGreater(width, 10)
                self.assertGreater(height, 10)
                self.assertEqual(data[24], 8)
                self.assertEqual(data[25], 6)

    def test_caption_ass_event_uses_libass_font_scaling_and_colors(self):
        with patch.object(app, "find_font", return_value="/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf"), \
                patch.object(app, "font_line_ratio", return_value=1.304):
            ev = app.caption_ass_event("अन्तर्राष्ट्रिय\nसमुदाय", 0.5, 2.5, 320, 280,
                                       32, "#ffeeaa", fade_in=0.2, fade_out=0.1)
        self.assertEqual(ev["font"], "Noto Sans Devanagari")
        self.assertAlmostEqual(ev["font_size"], 32 * 1.304, places=3)
        self.assertEqual(ev["color"], "&HAAEEFF&")
        self.assertEqual(ev["text"], "अन्तर्राष्ट्रिय\\Nसमुदाय")
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "captions.ass"
            app.write_caption_ass(path, 640, 360, [ev])
            text = path.read_text(encoding="utf-8")
            self.assertIn("PlayResX: 640", text)
            self.assertIn("WrapStyle: 2", text)
            self.assertIn("\\fnNoto Sans Devanagari\\fs41.73", text)
            self.assertIn("\\pos(320.0,280.0)", text)
            self.assertIn("\\fad(200,100)", text)

    def test_build_timeline_cmd_uses_ass_for_caption_text(self):
        clip = app.TimelineClip(
            kind="text", text="Hello caption that definitely wraps onto several lines", text_size=5,
            text_color="#ffeeaa", text_x=50, text_y=82, text_w=40, text_h=14, text_shape="banner",
            text_bg="#112233", text_bg_opacity=80,
            trans_in="fade", trans_out="fade", trans_in_dur=0.2, trans_out_dur=0.2,
            at=0.5, duration=2.0, track=1,
        )
        project = app.TimelineProject(clips=[clip], width=640, height=360, frameRate={"num": 30, "den": 1})
        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            with patch.object(app, "ffmpeg_has_filter", return_value=True):
                cmd, duration, mode = app.build_timeline_cmd(project, td_path / "out.mp4", td_path)
            joined = " ".join(cmd)
            self.assertEqual(mode, "timeline")
            self.assertGreaterEqual(duration, 2.5)
            self.assertIn("shape_0.png", joined)
            self.assertIn("overlay=", joined)
            self.assertIn("ass=captions.ass", joined)
            self.assertNotIn("drawtext=", joined)
            self.assertIn("enable='between(t,0.500,2.500)'", joined)
            self.assertTrue((td_path / "shape_0.png").exists())
            self.assertFalse((td_path / "text_0.txt").exists())
            ass = (td_path / "captions.ass").read_text(encoding="utf-8")
            self.assertIn("Dialogue: 0,0:00:00.50,0:00:02.50,Caption", ass)
            self.assertIn("\\pos(320.0,295.2)", ass)
            self.assertIn("\\fad(200,200)", ass)
            self.assertIn("\\N", ass)

    def test_build_timeline_cmd_falls_back_to_drawtext_without_ass_filter(self):
        clip = app.TimelineClip(
            kind="text", text="Hello fallback", text_size=5, text_x=50, text_y=82,
            text_w=60, text_h=14, text_shape="none", at=0.0, duration=1.0, track=1,
        )
        project = app.TimelineProject(clips=[clip], width=640, height=360, frameRate={"num": 30, "den": 1})
        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            with patch.object(app, "ffmpeg_has_filter", return_value=False):
                cmd, _, _ = app.build_timeline_cmd(project, td_path / "out.mp4", td_path)
            joined = " ".join(cmd)
            self.assertIn("drawtext=", joined)
            self.assertNotIn("ass=captions.ass", joined)
            self.assertTrue((td_path / "text_0.txt").exists())

    def test_build_cmd_single_export_uses_ass_and_shape_overlay(self):
        s = app.Settings(
            id="test", start=0, end=2, text="नमस्ते संसार", text_size=5, text_color="#ffffff",
            text_x=50, text_y=80, text_w=60, text_h=14, text_shape="bubble",
            text_bg="#000000", text_bg_opacity=70, format="mp4", quality="fast",
        )
        meta = {"duration": 2.0, "width": 640, "height": 360, "has_audio": False, "kind": "video"}
        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            with patch.object(app, "ffmpeg_has_filter", return_value=True):
                cmd, dur, mode = app.build_cmd(s, meta, td_path / "src.mp4", td_path / "out.mp4", td_path)
            joined = " ".join(cmd)
            self.assertEqual(mode, "encode")
            self.assertAlmostEqual(dur, 2.0, places=2)
            self.assertIn("-filter_complex", joined)
            self.assertIn("ass=captions.ass", joined)
            self.assertIn("overlay=", joined)
            self.assertNotIn("drawtext=", joined)
            self.assertTrue((td_path / "shape.png").exists())
            self.assertTrue((td_path / "captions.ass").exists())


if __name__ == "__main__":
    unittest.main()
