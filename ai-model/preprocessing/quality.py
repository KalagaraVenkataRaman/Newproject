"""Image quality gate run before any model sees the photo.

Rejects photos that are too small, too blurry, too dark or blown out, and
returns farmer-friendly reasons. Thresholds are conservative defaults; Phase 5
re-tunes them on real field photos and records them in the model metadata.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np


@dataclass(frozen=True)
class QualityThresholds:
    min_side: int = 224
    min_blur_var: float = 60.0      # variance of Laplacian on 512px-wide grey image
    min_brightness: float = 40.0    # mean grey level 0–255
    max_brightness: float = 225.0
    max_clipped_frac: float = 0.35  # fraction of pixels at 0 or 255


@dataclass
class QualityReport:
    width: int
    height: int
    blur_score: float
    brightness: float
    clipped_fraction: float
    passed: bool
    problems: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "width": self.width, "height": self.height,
            "blur_score": round(self.blur_score, 1), "brightness": round(self.brightness, 1),
            "clipped_fraction": round(self.clipped_fraction, 3),
            "passed": self.passed, "problems": self.problems,
        }


def decode_image(data: bytes) -> np.ndarray:
    """Decode bytes to a BGR uint8 array. Raises ValueError if not a readable image."""
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("File is not a readable image.")
    return img


def assess_quality(img_bgr: np.ndarray, t: QualityThresholds = QualityThresholds()) -> QualityReport:
    h, w = img_bgr.shape[:2]
    grey = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    if w > 512:  # normalise scale so the blur score is comparable across phones
        grey = cv2.resize(grey, (512, int(h * 512 / w)), interpolation=cv2.INTER_AREA)
    blur = float(cv2.Laplacian(grey, cv2.CV_64F).var())
    brightness = float(grey.mean())
    clipped = float(((grey <= 2) | (grey >= 253)).mean())

    problems: list[str] = []
    if min(h, w) < t.min_side:
        problems.append(f"Photo is too small. Use at least {t.min_side}×{t.min_side} pixels.")
    if blur < t.min_blur_var:
        problems.append("Photo looks blurry. Hold the phone steady and tap to focus on the leaf.")
    if brightness < t.min_brightness:
        problems.append("Photo is too dark. Take it in daylight.")
    elif brightness > t.max_brightness or clipped > t.max_clipped_frac:
        problems.append("Photo is too bright or washed out. Avoid direct sun glare on the leaf.")

    return QualityReport(w, h, blur, brightness, clipped, passed=not problems, problems=problems)
