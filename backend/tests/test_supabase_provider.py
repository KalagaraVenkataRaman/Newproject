"""Supabase provider against a mocked GoTrue API (no network)."""
import httpx
import pytest

from app.core.config import Settings
from app.core.errors import AppError
from app.schemas.auth import RegisterRequest
from app.services.auth_service import SupabaseAuthProvider


class FakeDB:
    def add(self, _): pass
    def commit(self): pass
    def rollback(self): pass


def provider(handler):
    s = Settings(auth_provider="supabase", supabase_url="https://x.supabase.co", supabase_anon_key="anon", supabase_jwt_secret="s" * 40,
                 environment="test")
    return SupabaseAuthProvider(s, client=httpx.Client(transport=httpx.MockTransport(handler)))


def test_login_success_and_headers():
    seen = {}
    def h(req):
        seen["url"], seen["apikey"] = str(req.url), req.headers["apikey"]
        return httpx.Response(200, json={"access_token": "tok", "expires_in": 3600})
    t = provider(h).login(FakeDB(), "A@B.co", "pw123456")
    assert t.access_token == "tok" and "grant_type=password" in seen["url"] and seen["apikey"] == "anon"


def test_login_invalid():
    p = provider(lambda r: httpx.Response(400, json={"error_description": "Invalid login credentials"}))
    with pytest.raises(AppError) as e:
        p.login(FakeDB(), "a@b.co", "x")
    assert e.value.code == "invalid_credentials"


def test_register_requires_confirmation():
    p = provider(lambda r: httpx.Response(200, json={"id": "11111111-1111-1111-1111-111111111111", "email": "a@b.co"}))
    t = p.register(FakeDB(), RegisterRequest(email="a@b.co", password="kisan2026", full_name="Ravi"))
    assert t.requires_email_confirmation and t.access_token is None


def test_register_duplicate():
    p = provider(lambda r: httpx.Response(422, json={"msg": "User already registered"}))
    with pytest.raises(AppError) as e:
        p.register(FakeDB(), RegisterRequest(email="a@b.co", password="kisan2026", full_name="Ravi"))
    assert e.value.code == "email_taken"


def test_recover_hides_errors_but_not_outages():
    provider(lambda r: httpx.Response(400, json={"msg": "whatever"})).request_password_reset(FakeDB(), "a@b.co")
    def down(_): raise httpx.ConnectError("boom")
    with pytest.raises(AppError) as e:
        provider(down).request_password_reset(FakeDB(), "a@b.co")
    assert e.value.code == "auth_unavailable"


def test_supabase_settings_require_keys():
    with pytest.raises(ValueError):
        Settings(auth_provider="supabase", environment="test", _env_file=None)
