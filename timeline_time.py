"""Rational frame-rate and frame/time conversion helpers for Cutroom."""

from fractions import Fraction
from math import isfinite
from typing import Optional


DEFAULT_FRAME_RATE = (30, 1)
MAX_FRAME_RATE = 240


def normalize_frame_rate(num: int, den: int = 1) -> tuple[int, int]:
    """Return a reduced positive rate, rejecting unreasonable project rates."""
    try:
        rate = Fraction(int(num), int(den))
    except (ValueError, ZeroDivisionError, TypeError, OverflowError) as exc:
        raise ValueError("Frame rate must be a positive rational number.") from exc
    if rate <= 0 or rate > MAX_FRAME_RATE:
        raise ValueError(f"Frame rate must be greater than 0 and no more than {MAX_FRAME_RATE} fps.")
    return rate.numerator, rate.denominator


def parse_ffprobe_rational(value: object) -> Optional[dict[str, int]]:
    """Parse ffprobe values such as '30000/1001'; return None for 0/0/N/A."""
    if value is None:
        return None
    try:
        rate = Fraction(str(value))
    except (ValueError, ZeroDivisionError, TypeError, OverflowError):
        return None
    if rate <= 0:
        return None
    return {"num": rate.numerator, "den": rate.denominator}


def frames_to_seconds(frame: int, num: int = 30, den: int = 1) -> float:
    """Convert an integer frame position to seconds at a rational frame rate."""
    num, den = normalize_frame_rate(num, den)
    return int(frame) * den / num


def seconds_to_frames(seconds: float, num: int = 30, den: int = 1) -> int:
    """Round a timestamp to the nearest frame, with half frames away from zero."""
    num, den = normalize_frame_rate(num, den)
    value = float(seconds)
    if not isfinite(value):
        raise ValueError("Timestamp must be finite.")
    exact_seconds = seconds if isinstance(seconds, Fraction) else Fraction(str(value))
    scaled = exact_seconds * num / den
    sign = -1 if scaled < 0 else 1
    magnitude = abs(scaled)
    whole, remainder = divmod(magnitude.numerator, magnitude.denominator)
    if remainder * 2 >= magnitude.denominator:
        whole += 1
    return sign * whole


def snap_seconds_to_frame(seconds: float, num: int = 30, den: int = 1) -> float:
    """Snap a timestamp to the nearest frame boundary."""
    return frames_to_seconds(seconds_to_frames(seconds, num, den), num, den)
