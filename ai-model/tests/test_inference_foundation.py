import json
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from inference.calibration import calibrate, softmax_with_temperature  # noqa: E402
from inference.registry import MetadataError, ModelRegistry, validate_metadata  # noqa: E402
from preprocessing.quality import assess_quality, decode_image  # noqa: E402


def meta(**over):
    m = {
        "name": "tomato-disease", "version": "1.0.0", "task": "disease_classifier", "crop_slug": "tomato",
        "architecture": "efficientnet_b0",
        "input": {"size": 224, "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]},
        "labels": ["tomato__early_blight", "tomato__healthy", "tomato__late_blight"],
        "calibration": {"temperature": 1.5, "tau_confident": 0.75, "tau_uncertain": 0.45, "min_margin": 0.2},
        "datasets": [{"name": "PlantVillage", "license": "CC BY-SA 3.0", "source": "https://example.org"}],
        "metrics": {"test": {"n_images": 100, "accuracy": 0.9, "macro_f1": 0.88}},
        "limitations": ["Trained mostly on lab images."],
        "stage": "staging",
    }
    m.update(over)
    return m


def write(root: Path, m: dict):
    d = root / m["name"] / m["version"]
    d.mkdir(parents=True, exist_ok=True)
    (d / "metadata.json").write_text(json.dumps(m))


# ---------- metadata validation ----------
def test_valid_metadata_passes():
    validate_metadata(meta())


@pytest.mark.parametrize("bad, msg", [
    ({"stage": "production"}, "field_test"),
    ({"labels": ["potato__x", "tomato__y"]}, "prefixed"),
    ({"calibration": {"temperature": 1, "tau_confident": 0.3, "tau_uncertain": 0.6, "min_margin": 0.1}}, "tau"),
    ({"datasets": [{"name": "x", "source": "y"}]}, "license"),
    ({"limitations": []}, "limitations"),
])
def test_invalid_metadata_rejected(bad, msg):
    with pytest.raises(MetadataError, match=msg):
        validate_metadata(meta(**bad))


# ---------- registry ----------
def test_registry_picks_newest_and_hides_staging(tmp_path):
    write(tmp_path, meta(version="1.0.0"))
    write(tmp_path, meta(version="1.2.0"))
    write(tmp_path, meta(name="potato-disease", crop_slug="potato", labels=["potato__a", "potato__b"], stage="experimental"))
    (tmp_path / "broken" / "0.0.1").mkdir(parents=True)
    (tmp_path / "broken" / "0.0.1" / "metadata.json").write_text("{not json")

    reg = ModelRegistry(tmp_path)
    assert reg.disease_model_for("tomato") is None, "staging not used unless allowed"
    assert reg.disease_model_for("tomato", allow_staging=True).version_str == "1.2.0"
    assert reg.supported_crops(allow_staging=True) == {"tomato"}, "experimental models never count"
    assert "broken/0.0.1" in reg.errors


def test_empty_registry(tmp_path):
    reg = ModelRegistry(tmp_path / "missing")
    assert reg.supported_crops() == set()


# ---------- calibration ----------
def test_softmax_sums_to_one_and_temperature_flattens():
    logits = np.array([4.0, 1.0, 0.0])
    p1 = softmax_with_temperature(logits, 1.0)
    p2 = softmax_with_temperature(logits, 3.0)
    assert abs(p1.sum() - 1) < 1e-9 and abs(p2.sum() - 1) < 1e-9
    assert p2.max() < p1.max()


def test_bands():
    cal = meta()["calibration"]
    labels = meta()["labels"]
    assert calibrate(np.array([8.0, 0.0, 0.0]), labels, cal).band == "likely"
    assert calibrate(np.array([1.5, 0.6, 0.0]), labels, cal).band == "possible"
    assert calibrate(np.array([0.1, 0.0, 0.05]), labels, cal).band == "unsure"
    r = calibrate(np.array([8.0, 0.0, 0.0]), labels, cal)
    assert [p.rank for p in r.top] == [1, 2, 3] and r.top[0].label == "tomato__early_blight"


def test_calibrate_deterministic():
    cal, labels = meta()["calibration"], meta()["labels"]
    x = np.array([1.0, 2.0, 0.5])
    assert calibrate(x, labels, cal) == calibrate(x, labels, cal)


# ---------- quality gate ----------
def _png(img):
    return cv2.imencode(".png", img)[1].tobytes()


def test_quality_sharp_image_passes():
    rng = np.random.default_rng(0)
    img = (rng.integers(40, 200, size=(400, 400, 3))).astype(np.uint8)
    r = assess_quality(decode_image(_png(img)))
    assert r.passed, r.problems


def test_quality_blurry_dark_small_rejected():
    flat = np.full((400, 400, 3), 120, np.uint8)
    assert not assess_quality(flat).passed  # no detail = blurry
    dark = (np.random.default_rng(1).integers(0, 25, size=(400, 400, 3))).astype(np.uint8)
    assert any("dark" in p for p in assess_quality(dark).problems)
    small = (np.random.default_rng(2).integers(40, 200, size=(100, 100, 3))).astype(np.uint8)
    assert any("small" in p for p in assess_quality(small).problems)


def test_decode_rejects_non_image():
    with pytest.raises(ValueError):
        decode_image(b"%PDF-1.4 not an image")
