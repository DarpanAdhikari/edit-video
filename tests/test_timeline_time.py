import unittest
from fractions import Fraction

from timeline_time import (
    frames_to_seconds,
    normalize_frame_rate,
    parse_ffprobe_rational,
    seconds_to_frames,
    snap_seconds_to_frame,
)


class TimelineTimeTests(unittest.TestCase):
    def test_integer_rate_round_trip(self):
        self.assertEqual(seconds_to_frames(1.0, 30, 1), 30)
        self.assertEqual(frames_to_seconds(30, 30, 1), 1.0)

    def test_ntsc_rate_is_reduced_and_round_trips(self):
        rate = normalize_frame_rate(60000, 2002)
        self.assertEqual(rate, (30000, 1001))
        frame = 17982
        timestamp = frames_to_seconds(frame, *rate)
        self.assertEqual(seconds_to_frames(timestamp, *rate), frame)

    def test_frame_time_conversion_rounding(self):
        half_frame = Fraction(1, 60)
        self.assertEqual(seconds_to_frames(half_frame, 30, 1), 1)
        self.assertEqual(seconds_to_frames(-half_frame, 30, 1), -1)
        self.assertEqual(snap_seconds_to_frame(1.01, 30, 1), 1.0)

    def test_ffprobe_rational_values(self):
        self.assertEqual(parse_ffprobe_rational("30000/1001"), {"num": 30000, "den": 1001})
        self.assertEqual(parse_ffprobe_rational("1/90000"), {"num": 1, "den": 90000})
        self.assertIsNone(parse_ffprobe_rational("0/0"))
        self.assertIsNone(parse_ffprobe_rational("N/A"))

    def test_invalid_frame_rates_are_rejected(self):
        with self.assertRaises(ValueError):
            normalize_frame_rate(30, 0)
        with self.assertRaises(ValueError):
            normalize_frame_rate(300, 1)


if __name__ == "__main__":
    unittest.main()
