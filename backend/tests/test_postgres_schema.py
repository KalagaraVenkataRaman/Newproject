"""Runs the ORM against the real Supabase schema on Postgres.
Skipped unless PG_TEST_URL points at a DB with database/tests/supabase_stub.sql + migrations loaded."""
import os

import pytest

PG = os.getenv("PG_TEST_URL")
pytestmark = pytest.mark.skipif(not PG, reason="PG_TEST_URL not set")


def test_orm_against_supabase_schema(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "test"); monkeypatch.setenv("AUTH_PROVIDER", "local")
    monkeypatch.setenv("JWT_SECRET", "x" * 40); monkeypatch.setenv("DATABASE_URL", PG)
    monkeypatch.setenv("MODEL_DIR", str(tmp_path))
    from app.core.config import get_settings
    from app.core.rate_limit import limiter
    from app.database.session import reset_engine_cache
    get_settings.cache_clear(); reset_engine_cache(); limiter.reset()
    from fastapi.testclient import TestClient
    from main import create_app
    with TestClient(create_app()) as c:
        # profiles.id references auth.users in Supabase: create the auth user first (trigger makes profile)
        from sqlalchemy import text
        from app.database.session import get_engine
        uid = "44444444-4444-4444-4444-444444444444"
        with get_engine().begin() as conn:
            conn.execute(text("insert into auth.users (id, email, raw_user_meta_data) values (:i, 'pg@example.com', '{\"full_name\":\"PG\"}') on conflict do nothing"), {"i": uid})
        from tests.conftest import make_token
        import jwt, time
        tok = jwt.encode({"sub": uid, "aud": "authenticated", "iss": "agrismart-local", "exp": int(time.time()) + 60}, "x" * 40, algorithm="HS256")
        h = {"Authorization": f"Bearer {tok}"}
        assert c.get("/api/auth/me", headers=h).json()["email"] == "pg@example.com"
        r = c.patch("/api/auth/me", headers=h, json={"preferred_language": "te", "farming_interests": ["rice", "cotton"], "latitude": 17.38, "longitude": 78.48})
        assert r.status_code == 200, r.text
        assert r.json()["farmer"]["farming_interests"] == ["rice", "cotton"]
        assert len(c.get("/api/crops").json()) == 15
        assert c.get("/api/dashboard", headers=h).status_code == 200
