"""Access-token verification and current-user dependencies.

Works for both auth providers: local tokens are signed with JWT_SECRET,
Supabase tokens with SUPABASE_JWT_SECRET. Both use HS256 and aud="authenticated".
"""

import time
import uuid
from dataclasses import dataclass

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.database.session import get_db
from app.models.entities import Profile

bearer = HTTPBearer(auto_error=False)
LOCAL_ISSUER = "agrismart-local"


@dataclass(frozen=True)
class CurrentUser:
    id: str
    email: str | None


def create_local_token(user_id: str, email: str | None, settings: Settings) -> tuple[str, int]:
    now = int(time.time())
    ttl = settings.access_token_minutes * 60
    claims = {"sub": user_id, "email": email, "aud": "authenticated", "iss": LOCAL_ISSUER,
              "role": "authenticated", "iat": now, "exp": now + ttl}
    return jwt.encode(claims, settings.jwt_secret, algorithm="HS256"), ttl


def decode_token(token: str, settings: Settings) -> dict:
    secret = settings.token_secret
    if not secret:
        raise AppError(500, "auth_not_configured", "Authentication is not configured on the server.")
    try:
        opts = {"require": ["exp", "sub"]}
        if settings.auth_provider == "local":
            return jwt.decode(token, secret, algorithms=["HS256"], audience="authenticated", issuer=LOCAL_ISSUER, options=opts)
        return jwt.decode(token, secret, algorithms=["HS256"], audience="authenticated", options=opts)
    except jwt.ExpiredSignatureError:
        raise AppError(401, "token_expired", "Your session has expired. Please sign in again.")
    except jwt.InvalidTokenError:
        raise AppError(401, "invalid_token", "Invalid authentication token.")


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    settings: Settings = Depends(get_settings),
) -> CurrentUser:
    if creds is None or creds.scheme.lower() != "bearer":
        raise AppError(401, "unauthorized", "Please sign in to continue.")
    claims = decode_token(creds.credentials, settings)
    return CurrentUser(id=claims["sub"], email=claims.get("email"))


def get_current_profile(user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)) -> Profile:
    try:
        uid = uuid.UUID(user.id)
    except ValueError:
        raise AppError(401, "invalid_token", "Invalid authentication token.")
    profile = db.get(Profile, uid)
    if profile is None:
        raise AppError(401, "account_not_found", "Your account could not be found. Please sign in again.")
    if not profile.is_active:
        raise AppError(403, "account_disabled", "This account has been disabled. Contact support.")
    return profile


def require_admin(profile: Profile = Depends(get_current_profile)) -> Profile:
    if profile.role != "admin":
        raise AppError(403, "forbidden", "Administrator access required.")
    return profile
