"""Turn raw model logits into calibrated probabilities and a confidence band.

The thresholds come from metadata.json (fitted on validation data in Phase 5).
This module contains no hard-coded thresholds and no randomness.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class RankedPrediction:
    rank: int
    label: str
    probability: float


@dataclass(frozen=True)
class CalibratedResult:
    band: str                     # "likely" | "possible" | "unsure"
    top: list[RankedPrediction]


def softmax_with_temperature(logits: np.ndarray, temperature: float) -> np.ndarray:
    if temperature <= 0:
        raise ValueError("temperature must be > 0")
    z = np.asarray(logits, dtype=np.float64) / temperature
    z = z - z.max()               # numerical stability
    e = np.exp(z)
    return e / e.sum()


def calibrate(logits: np.ndarray, labels: list[str], calibration: dict, top_k: int = 3) -> CalibratedResult:
    if len(logits) != len(labels):
        raise ValueError(f"logits ({len(logits)}) and labels ({len(labels)}) differ in length")
    probs = softmax_with_temperature(logits, calibration["temperature"])
    order = np.argsort(-probs)[: max(1, min(top_k, len(labels)))]
    top = [RankedPrediction(rank=i + 1, label=labels[j], probability=float(probs[j])) for i, j in enumerate(order)]

    p1 = top[0].probability
    margin = p1 - (top[1].probability if len(top) > 1 else 0.0)
    if p1 >= calibration["tau_confident"] and margin >= calibration["min_margin"]:
        band = "likely"
    elif p1 >= calibration["tau_uncertain"]:
        band = "possible"
    else:
        band = "unsure"
    return CalibratedResult(band=band, top=top)
