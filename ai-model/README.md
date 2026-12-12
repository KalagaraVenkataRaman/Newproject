# AgriSmart AI — model pipeline

```
datasets/        raw + processed data (git-ignored; see DATASETS.md in Phase 5)
preprocessing/   quality gate (built), dataset prep + leakage-safe splits (Phase 5)
training/        transfer learning: EfficientNet-B0 / MobileNetV3 (Phase 5)
evaluation/      confusion matrix, per-class P/R/F1, calibration (Phase 5)
inference/       model registry + calibration (built), ONNX runtime service (Phase 4)
models/          <name>/<version>/{model.onnx, metadata.json}
tests/
```

## What exists after Phase 1

| File | Purpose |
|---|---|
| `models/metadata.schema.json` | Contract every exported model must satisfy (datasets + licences, calibrated thresholds, test metrics, limitations). |
| `inference/registry.py` | Discovers models on disk, validates metadata, picks the newest eligible model per crop. A crop counts as "AI-supported" only when a validated model exists. Production stage requires field-test metrics. |
| `inference/calibration.py` | Temperature-scaled softmax → top-k predictions → `likely / possible / unsure` band from thresholds stored in metadata. Deterministic; no hard-coded thresholds. |
| `preprocessing/quality.py` | Rejects photos that are too small, blurry, dark or washed out, with plain-language reasons. |

No trained model is included yet — so the app will correctly report that AI detection is unavailable for every crop until Phase 5 produces one.

## Run tests
```bash
pip install -r requirements.txt
pytest tests
```
