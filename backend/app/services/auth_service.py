"""Authentication providers.

LocalAuthProvider    – users + scrypt hashes in our DB, our own JWTs. Default; zero setup.
SupabaseAuthProvider – delegates to Supabase Auth (GoTrue) REST API. Profiles are
                       created by the on_auth_user_created trigger in the migration.

Both return the same TokenResponse so the frontend never knows which is active.
"""

from __future__ import annotations

import logging
import secrets
from datetime import UTC, datetime, timedelta
from typing import Protocol

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.core.passwords import hash_password, hash_token, verify_password
from app.core.security import create_local_token
from app.models.entities import FarmerProfile, LocalCredential, LocalPasswordReset, Notification, Profile
from app.schemas.auth import RegisterRequest, TokenResponse

log = logging.getLogger("agrismart.auth")

MAX_FAILED = 5
LOCK_MINUTES = 15
RESET_TTL_MINUTES = 30
INVALID_LOGIN = AppError(401, "invalid_credentials", "Email or password is incorrect.")


def _now() -> datetime:
    return datetime.now(UTC)


def _aware(dt: datetime | None) -> datetime | None:
    # SQLite returns naive datetimes; treat them as UTC.
    return dt.replace(tzinfo=UTC) if dt is not None and dt.tzinfo is None else dt


def welcome_notification(user_id) -> Notification:
    return Notification(
        user_id=user_id, kind="system", title="Welcome to AgriSmart AI",
        body="Complete your profile with your location to get local weather guidance.", link="/profile",
    )


class AuthProvider(Protocol):
    def register(self, db: Session, req: RegisterRequest) -> TokenResponse: ...
    def login(self, db: Session, email: str, password: str) -> TokenResponse: ...
    def request_password_reset(self, db: Session, email: str) -> None: ...
    def reset_password(self, db: Session, token: str, new_password: str) -> None: ...


class LocalAuthProvider:
    def __init__(self, settings: Settings):
        self.s = settings

    def _token(self, profile: Profile) -> TokenResponse:
        tok, ttl = create_local_token(str(profile.id), profile.email, self.s)
        return TokenResponse(access_token=tok, expires_in=ttl)

    def register(self, db: Session, req: RegisterRequest) -> TokenResponse:
        email = req.email.lower()
        if db.scalar(select(Profile.id).where(func.lower(Profile.email) == email)):
            raise AppError(409, "email_taken", "An account with this email already exists. Try signing in.")
        profile = Profile(email=email, full_name=req.full_name)
        db.add(profile)
        db.flush()
        db.add_all([
            LocalCredential(user_id=profile.id, password_hash=hash_password(req.password)),
            FarmerProfile(user_id=profile.id, preferred_language=req.preferred_language, farming_interests=[]),
            welcome_notification(profile.id),
        ])
        db.commit()
        return self._token(profile)

    def login(self, db: Session, email: str, password: str) -> TokenResponse:
        profile = db.scalar(select(Profile).where(func.lower(Profile.email) == email.lower()))
        cred = db.get(LocalCredential, profile.id) if profile else None
        if not profile or not cred:
            verify_password(password, hash_password("timing-equaliser"))  # same cost as a real check
            raise INVALID_LOGIN
        locked = _aware(cred.locked_until)
        if locked and locked > _now():
            raise AppError(429, "account_locked", f"Too many failed attempts. Try again in {LOCK_MINUTES} minutes.")
        if not verify_password(password, cred.password_hash):
            cred.failed_attempts += 1
            if cred.failed_attempts >= MAX_FAILED:
                cred.locked_until = _now() + timedelta(minutes=LOCK_MINUTES)
                cred.failed_attempts = 0
            db.commit()
            raise INVALID_LOGIN
        if not profile.is_active:
            raise AppError(403, "account_disabled", "This account has been disabled. Contact support.")
        cred.failed_attempts, cred.locked_until = 0, None
        db.commit()
        return self._token(profile)

    def request_password_reset(self, db: Session, email: str) -> None:
        profile = db.scalar(select(Profile).where(func.lower(Profile.email) == email.lower()))
        if not profile or not profile.is_active:
            return  # never reveal whether an account exists
        raw = secrets.token_urlsafe(32)
        db.add(LocalPasswordReset(user_id=profile.id, token_hash=hash_token(raw), expires_at=_now() + timedelta(minutes=RESET_TTL_MINUTES)))
        db.commit()
        link = f"{self.s.frontend_url.rstrip('/')}/reset-password?token={raw}"
        # Local mode has no email service: the link goes to the server log.
        # Production deployments should use AUTH_PROVIDER=supabase (which emails it).
        log.warning("Password reset link for %s (valid %d min): %s", profile.email, RESET_TTL_MINUTES, link)

    def reset_password(self, db: Session, token: str, new_password: str) -> None:
        row = db.scalar(select(LocalPasswordReset).where(LocalPasswordReset.token_hash == hash_token(token)))
        if not row or row.used_at or _aware(row.expires_at) < _now():
            raise AppError(400, "invalid_reset_token", "This reset link is invalid or has expired. Request a new one.")
        cred = db.get(LocalCredential, row.user_id)
        if not cred:
            raise AppError(400, "invalid_reset_token", "This reset link is invalid or has expired. Request a new one.")
        cred.password_hash = hash_password(new_password)
        cred.failed_attempts, cred.locked_until = 0, None
        row.used_at = _now()
        db.commit()


class SupabaseAuthProvider:
    def __init__(self, settings: Settings, client: httpx.Client | None = None):
        self.s = settings
        self.base = settings.supabase_url.rstrip("/") + "/auth/v1"
        self.client = client or httpx.Client(timeout=15)

    def _headers(self, bearer: str | None = None) -> dict:
        return {"apikey": self.s.supabase_anon_key, "Authorization": f"Bearer {bearer or self.s.supabase_anon_key}",
                "Content-Type": "application/json"}

    def _call(self, method: str, path: str, json: dict, bearer: str | None = None) -> dict:
        try:
            r = self.client.request(method, self.base + path, json=json, headers=self._headers(bearer))
        except httpx.HTTPError:
            raise AppError(503, "auth_unavailable", "Sign-in service is unreachable. Please try again shortly.")
        data = r.json() if r.content else {}
        if r.status_code >= 400:
            msg = (data.get("msg") or data.get("error_description") or data.get("message") or "").lower()
            if "already registered" in msg or "already exists" in msg:
                raise AppError(409, "email_taken", "An account with this email already exists. Try signing in.")
            if "invalid login" in msg or r.status_code == 400 and path.startswith("/token"):
                raise INVALID_LOGIN
            if "email not confirmed" in msg:
                raise AppError(403, "email_not_confirmed", "Please confirm your email first — check your inbox.")
            if r.status_code == 429:
                raise AppError(429, "rate_limited", "Too many attempts. Please wait a minute and try again.")
            if r.status_code in (401, 403) and path == "/user":
                raise AppError(400, "invalid_reset_token", "This reset link is invalid or has expired. Request a new one.")
            log.error("Supabase auth error %s on %s: %s", r.status_code, path, data)
            raise AppError(400, "auth_error", "Could not complete the request. Please check your details.")
        return data

    def register(self, db: Session, req: RegisterRequest) -> TokenResponse:
        data = self._call("POST", "/signup", {
            "email": req.email.lower(), "password": req.password,
            "data": {"full_name": req.full_name, "preferred_language": req.preferred_language},
            "options": {"email_redirect_to": f"{self.s.frontend_url.rstrip('/')}/login"},
        })
        user = data.get("user") or data
        if user.get("id"):
            try:  # profile row exists via trigger; add the welcome notification
                import uuid as _uuid
                db.add(welcome_notification(_uuid.UUID(user["id"])))
                db.commit()
            except Exception:  # noqa: BLE001 — non-critical
                db.rollback()
        if data.get("access_token"):
            return TokenResponse(access_token=data["access_token"], expires_in=data.get("expires_in"))
        return TokenResponse(access_token=None, expires_in=None, requires_email_confirmation=True)

    def login(self, db: Session, email: str, password: str) -> TokenResponse:
        data = self._call("POST", "/token?grant_type=password", {"email": email.lower(), "password": password})
        return TokenResponse(access_token=data["access_token"], expires_in=data.get("expires_in"))

    def request_password_reset(self, db: Session, email: str) -> None:
        try:
            self._call("POST", f"/recover?redirect_to={self.s.frontend_url.rstrip('/')}/reset-password", {"email": email.lower()})
        except AppError as e:
            if e.code in ("auth_unavailable", "rate_limited"):
                raise
            # swallow everything else — never reveal whether the account exists

    def reset_password(self, db: Session, token: str, new_password: str) -> None:
        # token = the recovery access_token Supabase puts in the reset link
        self._call("PUT", "/user", {"password": new_password}, bearer=token)


def get_auth_provider(settings: Settings) -> AuthProvider:
    return LocalAuthProvider(settings) if settings.auth_provider == "local" else SupabaseAuthProvider(settings)
