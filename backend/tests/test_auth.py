import time

from tests.conftest import make_token, register


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok", "version": "0.2.0", "environment": "test", "auth_provider": "local", "database": "ok"}


def test_register_login_me(client):
    h = register(client)
    me = client.get("/api/auth/me", headers=h).json()
    assert me["email"] == "ravi@example.com" and me["full_name"] == "Ravi Kumar" and me["role"] == "farmer"
    assert me["farmer"]["preferred_language"] == "te"
    r = client.post("/api/auth/login", json={"email": "RAVI@example.com", "password": "kisan2026"})
    assert r.status_code == 200 and r.json()["access_token"]


def test_register_validation_and_duplicates(client):
    register(client)
    r = client.post("/api/auth/register", json={"email": "ravi@example.com", "password": "kisan2026", "full_name": "R K"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "email_taken"
    r = client.post("/api/auth/register", json={"email": "bad", "password": "short", "full_name": "x"})
    assert r.status_code == 422
    fields = {d["field"] for d in r.json()["error"]["details"]}
    assert {"email", "password", "full_name"} <= fields
    r = client.post("/api/auth/register", json={"email": "a@b.co", "password": "onlyletters", "full_name": "Ab"})
    assert r.status_code == 422


def test_wrong_password_and_lockout(client):
    register(client)
    for _ in range(5):
        r = client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "wrong1234"})
        assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_credentials"
    r = client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "kisan2026"})
    assert r.status_code == 429 and r.json()["error"]["code"] == "account_locked"


def test_unknown_email_same_error(client):
    r = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "kisan2026"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_credentials"


def test_tokens(client):
    assert client.get("/api/auth/me").status_code == 401
    expired = make_token(exp=int(time.time()) - 5)
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"}).json()["error"]["code"] == "token_expired"
    for bad in (make_token(aud="anon"), make_token(iss="someone-else"), "garbage"):
        assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad}"}).json()["error"]["code"] == "invalid_token"
    # valid signature but user doesn't exist
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {make_token()}"}).json()["error"]["code"] == "account_not_found"


def test_password_reset_flow(client, caplog):
    register(client)
    caplog.set_level("WARNING")
    r = client.post("/api/auth/forgot-password", json={"email": "ravi@example.com"})
    assert r.status_code == 202
    link = next(rec.getMessage() for rec in caplog.records if "reset-password?token=" in rec.getMessage())
    token = link.split("token=")[1].strip()
    # unknown email returns identical response
    assert client.post("/api/auth/forgot-password", json={"email": "x@example.com"}).json() == r.json()
    assert client.post("/api/auth/reset-password", json={"token": token, "password": "newpass2026"}).status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": token, "password": "again2026x"}).status_code == 400  # single use
    assert client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "kisan2026"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "newpass2026"}).status_code == 200


def test_profile_update(client):
    h = register(client)
    r = client.patch("/api/auth/me", headers=h, json={
        "full_name": "  Ravi   Kumar Reddy ", "district": "Krishna", "state": "Andhra Pradesh", "pincode": "521001",
        "latitude": 16.5062, "longitude": 80.648, "farming_interests": ["rice", "Chilli", "rice"], "preferred_language": "hi",
    })
    assert r.status_code == 200, r.text
    me = r.json()
    assert me["full_name"] == "Ravi Kumar Reddy"
    assert me["farmer"]["farming_interests"] == ["rice", "chilli"]
    assert me["farmer"]["latitude"] == 16.5062 and me["farmer"]["preferred_language"] == "hi"
    assert me["profile_completion"] > 50
    assert client.patch("/api/auth/me", headers=h, json={"pincode": "12"}).status_code == 422
    assert client.patch("/api/auth/me", headers=h, json={"latitude": 200}).status_code == 422
    # role cannot be changed through the profile endpoint
    client.patch("/api/auth/me", headers=h, json={"role": "admin"})
    assert client.get("/api/auth/me", headers=h).json()["role"] == "farmer"


def test_auth_rate_limit(client):
    codes = [client.post("/api/auth/login", json={"email": "x@example.com", "password": "abc12345"}).status_code for _ in range(12)]
    assert codes[-1] == 429


def test_cors_allow_list(client):
    ok = client.options("/api/health", headers={"Origin": "https://agrismart.example", "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "https://agrismart.example"
    bad = client.options("/api/health", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in bad.headers


def test_rate_limit_key_uses_proxy_ip_only_when_trusted(monkeypatch):
    from starlette.requests import Request
    from app.core.config import get_settings
    from app.core.rate_limit import client_ip

    req = Request({"type": "http", "headers": [(b"x-forwarded-for", b"203.0.113.9, 10.0.0.1")], "client": ("10.0.0.1", 1234)})
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "false"); get_settings.cache_clear()
    assert client_ip(req) == "10.0.0.1"          # not trusted: spoofable header ignored
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "true"); get_settings.cache_clear()
    assert client_ip(req) == "203.0.113.9"       # behind Vercel/Render: real visitor IP
    get_settings.cache_clear()
