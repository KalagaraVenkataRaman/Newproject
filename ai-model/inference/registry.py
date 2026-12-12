"""Model registry: discovers exported models on disk and picks the one to use.

Layout:
    models/<name>/<version>/metadata.json
    models/<name>/<version>/model.onnx

Adding a crop = drop a new folder here (and a row in model_versions).
No application code changes are needed.

Safety rules enforced here (not left to callers):
  * a model with invalid metadata is skipped, never loaded;
  * a model is "production" only if it reports field-test metrics;
  * a crop with no eligible disease model reports ai_detection_available=False.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path

log = logging.getLogger(__name__)

REQUIRED_KEYS = {"name", "version", "task", "architecture", "input", "labels", "calibration", "datasets", "metrics", "limitations", "stage"}


class MetadataError(ValueError):
    pass


@dataclass(frozen=True)
class ModelEntry:
    name: str
    version: tuple[int, int, int]
    task: str
    crop_slug: str | None
    stage: str
    labels: list[str]
    calibration: dict
    input: dict
    path: Path
    metadata: dict

    @property
    def version_str(self) -> str:
        return ".".join(map(str, self.version))

    @property
    def artifact_path(self) -> Path:
        return self.path / self.metadata.get("artifact", "model.onnx")


def validate_metadata(meta: dict) -> None:
    """Lightweight structural validation (full JSON Schema check runs in CI)."""
    missing = REQUIRED_KEYS - meta.keys()
    if missing:
        raise MetadataError(f"missing keys: {sorted(missing)}")
    if meta["task"] == "disease_classifier" and not meta.get("crop_slug"):
        raise MetadataError("disease_classifier requires crop_slug")
    labels = meta["labels"]
    if len(labels) < 2 or len(set(labels)) != len(labels):
        raise MetadataError("labels must be >=2 and unique")
    if meta["task"] == "disease_classifier":
        bad = [lb for lb in labels if not lb.startswith(f"{meta['crop_slug']}__")]
        if bad:
            raise MetadataError(f"labels not prefixed with crop slug: {bad[:3]}")
    cal = meta["calibration"]
    for k in ("temperature", "tau_confident", "tau_uncertain", "min_margin"):
        if k not in cal:
            raise MetadataError(f"calibration.{k} missing")
    if cal["temperature"] <= 0:
        raise MetadataError("calibration.temperature must be > 0")
    if not (0 <= cal["tau_uncertain"] <= cal["tau_confident"] <= 1):
        raise MetadataError("require 0 <= tau_uncertain <= tau_confident <= 1")
    if not meta["datasets"] or any("license" not in d for d in meta["datasets"]):
        raise MetadataError("every dataset must declare a license")
    if not meta["limitations"]:
        raise MetadataError("limitations must not be empty")
    if meta["stage"] == "production" and "field_test" not in meta["metrics"]:
        raise MetadataError("production models must report field_test metrics")


def _parse_version(v: str) -> tuple[int, int, int]:
    parts = v.split(".")
    if len(parts) != 3 or not all(p.isdigit() for p in parts):
        raise MetadataError(f"bad version {v!r}")
    return int(parts[0]), int(parts[1]), int(parts[2])


class ModelRegistry:
    ELIGIBLE_STAGES = ("production", "staging")

    def __init__(self, root: str | Path):
        self.root = Path(root)
        self.entries: list[ModelEntry] = []
        self.errors: dict[str, str] = {}
        self.refresh()

    def refresh(self) -> None:
        self.entries, self.errors = [], {}
        if not self.root.exists():
            log.warning("Model directory %s does not exist", self.root)
            return
        for meta_file in sorted(self.root.glob("*/*/metadata.json")):
            key = str(meta_file.parent.relative_to(self.root))
            try:
                meta = json.loads(meta_file.read_text(encoding="utf-8"))
                validate_metadata(meta)
                self.entries.append(
                    ModelEntry(
                        name=meta["name"],
                        version=_parse_version(meta["version"]),
                        task=meta["task"],
                        crop_slug=meta.get("crop_slug"),
                        stage=meta["stage"],
                        labels=list(meta["labels"]),
                        calibration=dict(meta["calibration"]),
                        input=dict(meta["input"]),
                        path=meta_file.parent,
                        metadata=meta,
                    )
                )
            except (json.JSONDecodeError, MetadataError) as e:
                self.errors[key] = str(e)
                log.error("Skipping model %s: %s", key, e)

    def disease_model_for(self, crop_slug: str, allow_staging: bool = False) -> ModelEntry | None:
        """Newest eligible disease model for a crop. Production preferred."""
        stages = self.ELIGIBLE_STAGES if allow_staging else ("production",)
        candidates = [e for e in self.entries if e.task == "disease_classifier" and e.crop_slug == crop_slug and e.stage in stages]
        if not candidates:
            return None
        return max(candidates, key=lambda e: (e.stage == "production", e.version))

    def model_for_task(self, task: str, allow_staging: bool = False) -> ModelEntry | None:
        stages = self.ELIGIBLE_STAGES if allow_staging else ("production",)
        candidates = [e for e in self.entries if e.task == task and e.stage in stages]
        return max(candidates, key=lambda e: (e.stage == "production", e.version)) if candidates else None

    def supported_crops(self, allow_staging: bool = False) -> set[str]:
        stages = self.ELIGIBLE_STAGES if allow_staging else ("production",)
        return {e.crop_slug for e in self.entries if e.task == "disease_classifier" and e.stage in stages and e.crop_slug}
