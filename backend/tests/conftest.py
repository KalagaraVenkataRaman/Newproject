import time

import jwt
import pytest
from fastapi.testclient import TestClient

SECRET = "test-secret-at-least-32-characters-long!!"


@pytest.fixture()
def client(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "test")
    monkeypatch.setenv("AUTH_PROVIDER", "local")
    monkeypatch.setenv("JWT_SECRET", SECRET)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/test.db")
    monkeypatch.setenv("MODEL_DIR", str(tmp_path / "models"))
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000,https://agrismart.example")
    from app.core.config import get_settings
    from app.core.rate_limit import limiter
    from app.database.session import reset_engine_cache
    from app.services.ml import get_registry

    get_settings.cache_clear(); reset_engine_cache(); get_registry.cache_clear(); limiter.reset()
    from main import create_app

    with TestClient(create_app()) as c:
        yield c


def register(client, email="ravi@example.com", password="kisan2026", name="Ravi Kumar", lang="te"):
    r = client.post("/api/auth/register", json={"email": email, "password": password, "full_name": name, "preferred_language": lang})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def make_token(**over):
    claims = {"sub": "11111111-1111-1111-1111-111111111111", "aud": "authenticated", "iss": "agrismart-local", "exp": int(time.time()) + 600}
    claims.update(over)
    return jwt.encode(claims, SECRET, algorithm="HS256")
