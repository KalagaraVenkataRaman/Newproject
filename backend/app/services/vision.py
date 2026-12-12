"""Crop photo analysis with a vision AI model (Google Gemini) — EXPERIMENTAL.

Used only while no validated, trained AgriSmart model exists for a crop.
Safety rules enforced in code, not left to the model:
  * likelihood is qualitative (likely / possible / unlikely); no percentages are shown,
    because an LLM's self-reported number is not a calibrated probability;
  * the chemical-control text is fixed by us; model text containing doses
    (e.g. "2 ml per litre") is dropped;
  * a photo that isn't a plant, or doesn't match the chosen crop, is flagged.
"""

from __future__ import annotations

import base64
import json
import logging
import re
from dataclasses import dataclass

import httpx

from app.core.config import Settings
from app.core.errors import AppError

log = logging.getLogger("agrismart.vision")

LANG_NAMES = {"en": "English", "hi": "Hindi (Devanagari script)", "te": "Telugu (Telugu script)"}

CHEMICAL_NOTE = {
    "en": "Spray only if your agricultural officer or KVK confirms it is needed. Use a product approved for this crop and "
          "follow the label exactly — dose, mixing, safety gear and waiting period before harvest. Never mix chemicals on your own.",
    "hi": "छिड़काव तभी करें जब कृषि अधिकारी या KVK इसकी पुष्टि करें। इस फसल के लिए स्वीकृत दवा ही लें और लेबल का पूरा पालन करें — "
          "मात्रा, मिलाने का तरीका, सुरक्षा उपकरण और कटाई से पहले की प्रतीक्षा अवधि। खुद से दवाएँ न मिलाएँ।",
    "te": "వ్యవసాయ అధికారి లేదా KVK అవసరమని నిర్ధారించినప్పుడే పిచికారీ చేయండి. ఈ పంటకు ఆమోదించిన మందునే వాడండి, లేబుల్‌ను "
          "పూర్తిగా పాటించండి — మోతాదు, కలిపే విధానం, రక్షణ సామగ్రి, కోతకు ముందు వేచి ఉండాల్సిన సమయం. మందులను మీరే కలపకండి.",
}

# Any quantity-like instruction: "2 ml", "2.5 g/L", "1 litre", "10%", "200 ppm", "per acre 500 g"
DOSE_RE = re.compile(r"\d+(?:[.,]\d+)?\s*(?:ml|mL|g|gm|gms|grams?|kg|l|L|lit(?:re|er)s?|%|ppm|cc)\b", re.IGNORECASE)

PROMPT = """You are an agricultural plant-health assistant for smallholder farmers in India.
The farmer says this photo is of: {crop}.
Look carefully at the image and assess visible plant health.

Rules:
- Base everything ONLY on what is visible. If unsure, say so and lower the likelihood.
- If the image is not a plant/crop, set is_plant=false.
- If the plant clearly is not {crop}, set crop_matches=false and name what it looks like in detected_crop.
- List up to 3 possible_conditions, most likely first. Use "Healthy" if no problem is visible.
  likelihood must be "likely", "possible" or "unlikely" — never a number.
- name_en: the condition's common English name (scientific pathogen in brackets if known).
- recommended_checks: simple things the farmer can check in the field to confirm (e.g. cut the stem and look inside).
- management: practical integrated-pest-management steps (cultural, sanitation, water, nutrition).
  NEVER mention pesticide/fungicide product names, brands, doses, quantities or mixing ratios.
- overall_confidence: "likely" only if the signs are clear and specific; "possible" if several causes fit; "unsure" if the photo cannot show enough.
- Write name, reasoning, visible_symptoms, recommended_checks, management, prevention, when_to_get_expert,
  image_issue and summary in {language}. Use simple words a farmer understands. Keep each item short.
"""

SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "is_plant": {"type": "BOOLEAN"},
        "crop_matches": {"type": "BOOLEAN"},
        "detected_crop": {"type": "STRING"},
        "image_issue": {"type": "STRING", "description": "Empty if the photo is fine, else what is wrong with it"},
        "summary": {"type": "STRING"},
        "overall_confidence": {"type": "STRING", "enum": ["likely", "possible", "unsure"]},
        "possible_conditions": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "name": {"type": "STRING"},
                    "name_en": {"type": "STRING"},
                    "likelihood": {"type": "STRING", "enum": ["likely", "possible", "unlikely"]},
                    "reasoning": {"type": "STRING"},
                },
                "required": ["name", "name_en", "likelihood", "reasoning"],
            },
        },
        "visible_symptoms": {"type": "ARRAY", "items": {"type": "STRING"}},
        "recommended_checks": {"type": "ARRAY", "items": {"type": "STRING"}},
        "management": {"type": "ARRAY", "items": {"type": "STRING"}},
        "prevention": {"type": "ARRAY", "items": {"type": "STRING"}},
        "when_to_get_expert": {"type": "STRING"},
    },
    "required": ["is_plant", "crop_matches", "summary", "overall_confidence", "possible_conditions",
                 "visible_symptoms", "recommended_checks", "management", "prevention", "when_to_get_expert"],
}


def _new_client() -> httpx.Client:
    return httpx.Client(timeout=45)


@dataclass
class VisionResult:
    model: str
    data: dict


def _clean_list(items: object, limit: int = 6) -> list[str]:
    out = []
    for it in items if isinstance(items, list) else []:
        s = " ".join(str(it).split())
        if s and not DOSE_RE.search(s) and s not in out:
            out.append(s[:300])
    return out[:limit]


def sanitize(raw: dict, language: str) -> dict:
    """Validate and constrain model output; never trust it blindly."""
    conds = []
    for c in raw.get("possible_conditions") or []:
        if not isinstance(c, dict):
            continue
        lk = c.get("likelihood") if c.get("likelihood") in ("likely", "possible", "unlikely") else "possible"
        name = " ".join(str(c.get("name", "")).split())[:120]
        if not name:
            continue
        reasoning = " ".join(str(c.get("reasoning", "")).split())[:400]
        conds.append({"name": name, "name_en": " ".join(str(c.get("name_en") or name).split())[:120],
                      "likelihood": lk, "reasoning": "" if DOSE_RE.search(reasoning) else reasoning})
    conds = conds[:3]
    overall = raw.get("overall_confidence") if raw.get("overall_confidence") in ("likely", "possible", "unsure") else "unsure"
    if overall == "likely" and not any(c["likelihood"] == "likely" for c in conds):
        overall = "possible"  # model can't claim more confidence overall than for any single condition
    return {
        "is_plant": bool(raw.get("is_plant", True)),
        "crop_matches": bool(raw.get("crop_matches", True)),
        "detected_crop": " ".join(str(raw.get("detected_crop") or "").split())[:80] or None,
        "image_issue": " ".join(str(raw.get("image_issue") or "").split())[:300] or None,
        "summary": " ".join(str(raw.get("summary") or "").split())[:600],
        "overall_confidence": overall,
        "possible_conditions": conds,
        "visible_symptoms": _clean_list(raw.get("visible_symptoms")),
        "recommended_checks": _clean_list(raw.get("recommended_checks")),
        "management": _clean_list(raw.get("management"), 8),
        "prevention": _clean_list(raw.get("prevention")),
        "chemical_note": CHEMICAL_NOTE.get(language, CHEMICAL_NOTE["en"]),
        "when_to_get_expert": " ".join(str(raw.get("when_to_get_expert") or "").split())[:400],
        "language": language,
    }


def analyse_photo(image: bytes, mime: str, crop_name: str, language: str, settings: Settings,
                  client: httpx.Client | None = None) -> VisionResult:
    if not settings.gemini_api_key:
        raise AppError(503, "vision_not_configured", "AI photo analysis is not set up yet.")
    body = {
        "contents": [{"role": "user", "parts": [
            {"text": PROMPT.format(crop=crop_name, language=LANG_NAMES.get(language, "English"))},
            {"inline_data": {"mime_type": mime, "data": base64.b64encode(image).decode()}},
        ]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json", "responseSchema": SCHEMA},
    }
    c = client or _new_client()
    last_status = None
    for model in settings.gemini_model_list:
        try:
            r = c.post(f"{settings.gemini_api_base.rstrip('/')}/models/{model}:generateContent", json=body, headers={"x-goog-api-key": settings.gemini_api_key})
        except httpx.HTTPError as e:
            log.warning("Gemini %s unreachable: %s", model, e)
            last_status = 0
            continue
        if r.status_code in (404, 429, 500, 503):  # model unavailable / quota / overloaded → try the next model
            log.warning("Gemini %s returned %s: %s", model, r.status_code, r.text[:300])
            last_status = r.status_code
            continue
        if r.status_code in (400, 401, 403):
            log.error("Gemini rejected request (%s): %s", r.status_code, r.text[:300])
            raise AppError(503, "vision_auth_error", "AI photo analysis is not available right now. Please try again later.")
        if r.status_code >= 400:
            last_status = r.status_code
            continue
        try:
            cand = r.json()["candidates"][0]
            text = "".join(p.get("text", "") for p in cand["content"]["parts"])
            return VisionResult(model=model, data=sanitize(json.loads(text), language))
        except (KeyError, IndexError, ValueError, TypeError) as e:
            log.error("Unexpected Gemini response from %s: %s", model, e)
            last_status = -1
            continue
    if last_status == 429:
        raise AppError(503, "vision_busy", "The AI is busy right now. Please wait a minute and try again.")
    raise AppError(503, "vision_unavailable", "AI photo analysis is not available right now. Please try again later.")
