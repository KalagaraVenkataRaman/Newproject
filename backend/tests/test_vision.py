import json

import cv2
import httpx
import numpy as np
import pytest

from tests.conftest import register

GOOD = cv2.imencode(".png", (np.random.default_rng(0).integers(40, 200, size=(400, 400, 3))).astype(np.uint8))[1].tobytes()


def gemini_reply(payload: dict, status=200):
    return httpx.Response(status, json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]})


SIGATOKA = {
    "is_plant": True, "crop_matches": True, "detected_crop": "Banana", "image_issue": "",
    "summary": "Leaf shows streaks typical of Sigatoka leaf spot.", "overall_confidence": "likely",
    "possible_conditions": [
        {"name": "Sigatoka leaf spot", "name_en": "Sigatoka leaf spot (Pseudocercospora)", "likelihood": "likely", "reasoning": "Dark streaks with yellow halos."},
        {"name": "Cordana leaf spot", "name_en": "Cordana leaf spot", "likelihood": "possible", "reasoning": "Oval spots possible."},
    ],
    "visible_symptoms": ["Brown-black streaks", "Yellow halos"],
    "recommended_checks": ["Check new leaves weekly"],
    "management": ["Remove and destroy badly affected leaves", "Spray Mancozeb 2.5 g per litre", "Improve drainage"],
    "prevention": ["Keep proper spacing"], "when_to_get_expert": "If spots spread to young leaves.",
}


@pytest.fixture()
def gemini(monkeypatch):
    """Route Gemini calls to a handler the test controls."""
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    from app.core.config import get_settings
    get_settings.cache_clear()
    calls = []
    state = {"handler": lambda req: gemini_reply(SIGATOKA)}

    def handler(req):
        calls.append(req)
        return state["handler"](req)

    from app.services import vision
    monkeypatch.setattr(vision, "_new_client", lambda: httpx.Client(transport=httpx.MockTransport(handler)))
    yield state, calls
    get_settings.cache_clear()


def detect(client, h, crop="banana", img=GOOD):
    return client.post("/api/detect", headers=h, data={"crop_slug": crop}, files={"image": ("leaf.png", img, "image/png")})


def test_analysis_success_saves_report_and_filters_doses(client, gemini):
    state, calls = gemini
    h = register(client, lang="te")
    r = detect(client, h)
    assert r.status_code == 200, r.text
    body = r.json()
    a = body["analysis"]
    assert body["status"] == "completed" and body["report_id"]
    assert a["possible_conditions"][0]["name_en"].startswith("Sigatoka")
    assert all("2.5 g" not in m for m in a["management"]), "dose instructions must be dropped"
    assert "Remove and destroy badly affected leaves" in a["management"]
    assert "లేబుల్" in a["chemical_note"], "fixed safety text in the farmer's language"
    assert "experimental" in a["engine"]
    # request: key in header (not URL), image inline, farmer's language in prompt
    req = calls[0]
    assert req.headers["x-goog-api-key"] == "test-key" and "key=" not in str(req.url)
    sent = json.loads(req.content)
    assert "Telugu" in sent["contents"][0]["parts"][0]["text"]
    assert sent["contents"][0]["parts"][1]["inline_data"]["mime_type"] == "image/png"
    # dashboard now has real data
    d = client.get("/api/dashboard", headers=h).json()
    assert d["total_reports"] == 1 and d["by_crop"][0]["key"] == "banana"
    assert d["recent_reports"][0]["top_label"].startswith("Sigatoka")


def test_overconfident_model_is_downgraded(client, gemini):
    state, _ = gemini
    state["handler"] = lambda req: gemini_reply({**SIGATOKA, "possible_conditions": [
        {"name": "x", "name_en": "x", "likelihood": "possible", "reasoning": ""}]})
    r = detect(client, register(client))
    assert r.json()["analysis"]["overall_confidence"] == "possible"
    assert r.json()["status"] == "completed"  # analysis shown; saved report marked uncertain


def test_not_a_plant_is_rejected(client, gemini):
    state, _ = gemini
    state["handler"] = lambda req: gemini_reply({**SIGATOKA, "is_plant": False, "possible_conditions": []})
    h = register(client)
    r = detect(client, h)
    assert r.json()["status"] == "rejected"
    assert client.get("/api/dashboard", headers=h).json()["total_reports"] == 0


def test_crop_mismatch_is_flagged(client, gemini):
    state, _ = gemini
    state["handler"] = lambda req: gemini_reply({**SIGATOKA, "crop_matches": False, "detected_crop": "Tomato"})
    r = detect(client, register(client))
    assert r.json()["message"].startswith("This may not be Banana — it looks like Tomato")


def test_quota_falls_back_then_reports_busy(client, gemini):
    state, calls = gemini
    seen = []

    def handler(req):
        seen.append(str(req.url))
        return httpx.Response(429, json={"error": {"message": "quota"}}) if "3.8" in str(req.url) else gemini_reply(SIGATOKA)
    state["handler"] = handler
    h = register(client)
    assert detect(client, h).json()["status"] == "completed"
    assert "3.8-flash" in seen[0] and "3.5-flash-lite" in seen[1]
    state["handler"] = lambda req: httpx.Response(429, json={})
    r = detect(client, h)
    assert r.status_code == 503 and r.json()["error"]["code"] == "vision_busy"


def test_bad_key_gives_friendly_error(client, gemini):
    state, _ = gemini
    state["handler"] = lambda req: httpx.Response(403, json={"error": {"message": "API key not valid"}})
    r = detect(client, register(client))
    assert r.status_code == 503 and r.json()["error"]["code"] == "vision_auth_error"


def test_blurry_photo_never_reaches_ai(client, gemini):
    _, calls = gemini
    blurry = cv2.imencode(".png", np.full((400, 400, 3), 120, np.uint8))[1].tobytes()
    assert detect(client, register(client), img=blurry).json()["status"] == "rejected"
    assert calls == []
