"""Local auth on a plain Postgres (e.g. Neon via Vercel): tables + enums + crops created at startup.
Skipped unless PG_PLAIN_URL points at an EMPTY database."""
import os

import pytest

PG = os.getenv("PG_PLAIN_URL")
pytestmark = pytest.mark.skipif(not PG, reason="PG_PLAIN_URL not set")


def test_bootstrap_and_auth_on_plain_postgres(monkeypatch, tmp_path):
    for k, v in {"ENVIRONMENT": "test", "AUTH_PROVIDER": "local", "JWT_SECRET": "y" * 40,
                 "DATABASE_URL": PG, "MODEL_DIR": str(tmp_path)}.items():
        monkeypatch.setenv(k, v)
    from app.core.config import get_settings
    from app.core.rate_limit import limiter
    from app.database.session import reset_engine_cache
    get_settings.cache_clear(); reset_engine_cache(); limiter.reset()
    from fastapi.testclient import TestClient
    from main import create_app
    for _ in range(2):  # second start must be a no-op
        with TestClient(create_app()) as c:
            assert len(c.get("/api/crops").json()) == 15
    with TestClient(create_app()) as c:
        r = c.post("/api/auth/register", json={"email": "plain@example.com", "password": "kisan2026", "full_name": "Plain PG"})
        assert r.status_code == 201, r.text
        h = {"Authorization": f"Bearer {r.json()['access_token']}"}
        me = c.patch("/api/auth/me", headers=h, json={"farming_interests": ["rice"], "preferred_language": "hi"}).json()
        assert me["farmer"]["farming_interests"] == ["rice"] and me["farmer"]["preferred_language"] == "hi"
        assert c.get("/api/dashboard", headers=h).json()["unread_notifications"] == 1
