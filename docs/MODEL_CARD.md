# Model card — AgriSmart AI disease classifiers

**Status: no model trained yet.** This card gets filled in during Phase 5 from each model's `metadata.json`.

## Intended use
A first opinion on likely leaf/fruit diseases from a single photo, for the crops listed as "AI detection available". It is not a confirmed diagnosis.

## Not intended for
- Deciding pesticide products or doses.
- Crops or diseases outside the model's labels (the app routes these to an expert instead).
- Estimating severity or yield loss (not trained for this).

## Data (to be completed)
| Dataset | Licence | Crops | Images | Notes |
|---|---|---|---|---|
| PlantVillage | to verify per variant | Tomato, Potato, Maize, Grape … | — | Lab images, plain background; does not represent field conditions. |

## Evaluation requirements before `production`
- Leakage-safe splits (group by source leaf/plant where the metadata allows; near-duplicate hashing otherwise).
- Per-class precision, recall, F1 and confusion matrix on the test split.
- Separate **field test set** of real farm photos, collected and labelled independently.
- Calibration: temperature scaling fitted on validation; ECE before/after reported.
- Thresholds `tau_confident`, `tau_uncertain`, `min_margin` chosen on validation, recorded in metadata.

## Known limitations
To be listed per model. Expected: lower accuracy on field photos, mixed infections, early-stage symptoms, nutrient deficiencies that look like disease.
