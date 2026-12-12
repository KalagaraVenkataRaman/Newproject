"""Bridge to the ai-model package (registry, calibration, quality gate).

The ai-model folder sits beside backend/ in the repo; AI_MODULE_DIR points to it.
"""

import sys
from functools import lru_cache
from pathlib import Path

from app.core.config import get_settings


BACKEND_DIR = Path(__file__).resolve().parents[2]


def resolve_dir(value: str) -> Path:
    """Relative paths are relative to backend/ (works locally, on Render and on Vercel)."""
    p = Path(value)
    return p if p.is_absolute() else (BACKEND_DIR / p).resolve()


def _ensure_path() -> None:
    p = str(resolve_dir(get_settings().ai_module_dir))
    if p not in sys.path:
        sys.path.insert(0, p)


_ensure_path()

from inference.registry import ModelRegistry  # noqa: E402
from preprocessing.quality import QualityReport, assess_quality, decode_image  # noqa: E402

__all__ = ["get_registry", "assess_quality", "decode_image", "QualityReport"]


@lru_cache
def get_registry() -> ModelRegistry:
    return ModelRegistry(resolve_dir(get_settings().model_dir))
