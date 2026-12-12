import io

import cv2
import httpx
import numpy as np

from tests.conftest import register


def png(img):
    return cv2.imencode(".png", img)[1].tobytes()


def test_crops_public(client):
    crops = client.get("/api/crops").json()
    assert len(crops) == 15
    assert all(c["ai_detection_available"] is False for c in crops), "no validated models exist yet"
    assert client.get("/api/crops/tomato").json()["name_te"] == "టమాటా"
    assert client.get("/api/crops/nope").status_code == 404


def test_dashboard_new_user_is_empty_and_real(client):
    h = register(client)
    d = client.get("/api/dashboard", headers=h).json()
    assert d["total_reports"] == 0 and d["recent_reports"] == [] and d["by_crop"] == []
    assert d["unread_notifications"] == 1 and d["notifications"][0]["title"] == "Welcome to AgriSmart AI"
    assert d["total_crops"] == 15 and d["ai_supported_crops"] == 0


def test_notifications_isolated_between_users(client):
    ravi = register(client)
    sita = register(client, email="sita@example.com", name="Sita")
    nid = client.get("/api/notifications", headers=ravi).json()[0]["id"]
    assert client.post(f"/api/notifications/{nid}/read", headers=sita).status_code == 404
    assert client.post(f"/api/notifications/{nid}/read", headers=ravi).json()["read_at"] is not None
    assert client.get("/api/dashboard", headers=ravi).json()["unread_notifications"] == 0
    assert client.get("/api/dashboard", headers=sita).json()["unread_notifications"] == 1
    assert client.post("/api/notifications/read-all", headers=sita).status_code == 204
    assert client.get("/api/dashboard", headers=sita).json()["unread_notifications"] == 0


def test_detect_requires_auth(client):
    assert client.post("/api/detect", data={"crop_slug": "tomato"}, files={"image": ("a.png", b"x", "image/png")}).status_code == 401


def test_detect_validation(client):
    h = register(client)
    good = png((np.random.default_rng(0).integers(40, 200, size=(400, 400, 3))).astype(np.uint8))
    # spoofed content type: PDF bytes named .jpg
    r = client.post("/api/detect", headers=h, data={"crop_slug": "tomato"}, files={"image": ("leaf.jpg", b"%PDF-1.4 hello", "image/jpeg")})
    assert r.status_code == 415
    r = client.post("/api/detect", headers=h, data={"crop_slug": "pineapple"}, files={"image": ("a.png", good, "image/png")})
    assert r.status_code == 422 and r.json()["error"]["code"] == "unknown_crop"
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (8 * 1024 * 1024 + 10)
    assert client.post("/api/detect", headers=h, data={"crop_slug": "tomato"}, files={"image": ("a.png", big, "image/png")}).status_code == 413


def test_detect_quality_and_honest_unavailable(client):
    h = register(client)
    blurry = png(np.full((400, 400, 3), 120, np.uint8))
    r = client.post("/api/detect", headers=h, data={"crop_slug": "tomato"}, files={"image": ("a.png", blurry, "image/png")})
    assert r.status_code == 200 and r.json()["status"] == "rejected" and r.json()["quality"]["problems"]
    good = png((np.random.default_rng(0).integers(40, 200, size=(400, 400, 3))).astype(np.uint8))
    r = client.post("/api/detect", headers=h, data={"crop_slug": "tomato"}, files={"image": ("a.png", good, "image/png")})
    body = r.json()
    assert body["status"] == "model_unavailable" and body["quality"]["passed"]
    assert "not available yet" in body["message"]


def test_weather_advice_with_mock(client, monkeypatch):
    h = register(client)
    payload = {"current": {"temperature_2m": 39.5, "relative_humidity_2m": 40, "wind_speed_10m": 22, "precipitation": 0, "weather_code": 1},
               "daily": {"time": ["2026-12-12", "2026-12-13"], "temperature_2m_max": [40, 39], "temperature_2m_min": [27, 26],
                         "precipitation_sum": [8, 0], "precipitation_probability_max": [80, 10]}}
    transport = httpx.MockTransport(lambda req: httpx.Response(200, json=payload))
    from app.services import weather as w
    real = w.fetch_raw
    monkeypatch.setattr(w, "fetch_raw", lambda lat, lon, settings, client=None: real(lat, lon, settings, httpx.Client(transport=transport)))
    w._cache.clear()
    r = client.get("/api/weather?lat=16.5&lon=80.6", headers=h)
    assert r.status_code == 200, r.text
    d = r.json()
    titles = {a["title"] for a in d["advice"]}
    assert {"Rain likely today", "Windy conditions", "High heat"} <= titles
    assert d["condition"] == "Mainly clear" and len(d["daily"]) == 2
    assert client.get("/api/weather?lat=999&lon=1", headers=h).status_code == 422


def test_dashboard_aggregates_own_reports_only(client):
    import uuid as _uuid
    from sqlalchemy import select
    from app.database.session import get_sessionmaker
    from app.models.entities import Crop, DiagnosisPrediction, DiagnosisReport, Profile

    ravi = register(client)
    register(client, email="sita@example.com", name="Sita")
    with get_sessionmaker()() as db:
        rid = db.scalar(select(Profile.id).where(Profile.email == "ravi@example.com"))
        sid = db.scalar(select(Profile.id).where(Profile.email == "sita@example.com"))
        tomato = db.scalar(select(Crop.id).where(Crop.slug == "tomato"))
        rice = db.scalar(select(Crop.id).where(Crop.slug == "rice"))
        r1 = DiagnosisReport(user_id=rid, crop_id=tomato, image_path="x", status="completed", confidence_band="likely")
        r1.predictions = [DiagnosisPrediction(model_label="tomato__early_blight", probability=0.8, rank=1)]
        db.add_all([r1,
                    DiagnosisReport(user_id=rid, crop_id=tomato, image_path="y", status="uncertain"),
                    DiagnosisReport(user_id=rid, crop_id=rice, image_path="z", status="rejected"),
                    DiagnosisReport(user_id=sid, crop_id=rice, image_path="s", status="completed")])
        db.commit()
    d = client.get("/api/dashboard", headers=ravi).json()
    assert d["total_reports"] == 3 and d["reports_this_month"] == 3
    assert d["by_crop"][0] == {"key": "tomato", "label": "Tomato", "count": 2}
    assert {s["key"]: s["count"] for s in d["by_status"]} == {"completed": 1, "uncertain": 1, "rejected": 1}
    assert any(r["top_label"] == "tomato__early_blight" for r in d["recent_reports"])


def test_timestamps_are_utc_aware(client):
    h = register(client)
    n = client.get("/api/notifications", headers=h).json()[0]
    assert n["created_at"].endswith(("Z", "+00:00")), n["created_at"]


def test_serverless_without_database_degrades_gracefully(monkeypatch, tmp_path):
    """On Vercel with no DATABASE_URL the API must stay up and explain, not crash (FUNCTION_INVOCATION_FAILED)."""
    for k, v in {"ENVIRONMENT": "production", "AUTH_PROVIDER": "local", "JWT_SECRET": "z" * 40, "VERCEL": "1",
                 "DATABASE_URL": "sqlite:///./agrismart.db", "MODEL_DIR": str(tmp_path)}.items():
        monkeypatch.setenv(k, v)
    from fastapi.testclient import TestClient
    from app.core.config import get_settings
    from app.core.rate_limit import limiter
    from app.database.session import reset_engine_cache
    get_settings.cache_clear(); reset_engine_cache(); limiter.reset()
    from main import create_app
    c = TestClient(create_app())
    h = c.get("/api/health")
    assert h.status_code == 200 and h.json()["database"] == "not_configured"
    r = c.post("/api/auth/register", json={"email": "a@b.co", "password": "kisan2026", "full_name": "Ab"})
    assert r.status_code == 503 and r.json()["error"]["code"] == "database_not_configured"
    assert c.get("/api/crops").status_code == 503
    get_settings.cache_clear(); reset_engine_cache()
