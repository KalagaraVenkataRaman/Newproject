import logging
import os
import secrets
from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

log = logging.getLogger("agrismart")


class Settings(BaseSettings):
    """All configuration comes from environment variables (or backend/.env locally)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: Literal["development", "production", "test"] = "development"
    api_version: str = "0.2.0"
    log_level: str = "INFO"
    # Comma-separated in the environment; use .cors_origin_list in code.
    cors_origins: str = "http://localhost:3000"
    frontend_url: str = "http://localhost:3000"
    # Behind a proxy (Vercel, Render) the client IP is in X-Forwarded-For.
    # Auto-enabled on Vercel; never enable when the app is reachable directly.
    trust_proxy_headers: bool = Field(default_factory=lambda: bool(os.getenv("VERCEL")))

    # ---- Auth ----
    # local:    backend stores users itself (scrypt hashes) and signs its own JWTs. Zero setup.
    # supabase: register/login/reset go through Supabase Auth; tokens are Supabase JWTs.
    auth_provider: Literal["local", "supabase"] = "local"
    jwt_secret: str = ""                       # local provider signing key
    access_token_minutes: int = Field(default=720, ge=5, le=60 * 24 * 7)

    # ---- Database ----
    # local default: SQLite file. Supabase: the Postgres connection string
    # (Settings → Database → Connection string, "Session pooler" URI).
    database_url: str = "sqlite:///./agrismart.db"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""
    supabase_storage_bucket: str = "crop-images"

    max_upload_mb: int = Field(default=8, ge=1, le=25)

    rate_limit_default: str = "120/minute"
    rate_limit_auth: str = "10/minute"
    rate_limit_detect: str = "10/minute"

    ai_module_dir: str = "../ai-model"
    model_dir: str = "../ai-model/models"

    weather_provider_url: str = "https://api.open-meteo.com/v1/forecast"
    weather_cache_minutes: int = 30

    # Vision AI (experimental photo analysis until a trained model exists). Get a key at aistudio.google.com/apikey
    gemini_api_key: str = ""
    gemini_models: str = "gemini-3.8-flash,gemini-3.5-flash-lite"  # tried in order (fallback on quota/unavailable)
    gemini_api_base: str = "https://generativelanguage.googleapis.com/v1beta"

    translate_api_key: str = ""
    tts_api_key: str = ""
    llm_api_key: str = ""

    @field_validator("cors_origins")
    @classmethod
    def no_wildcard(cls, v: str) -> str:
        if "*" in v:
            raise ValueError("CORS_ORIGINS must list explicit origins, not '*'")
        return v

    @model_validator(mode="after")
    def check_secrets(self) -> "Settings":
        if self.auth_provider == "local" and not self.jwt_secret:
            if self.environment == "production":
                raise ValueError("JWT_SECRET is required in production when AUTH_PROVIDER=local")
            # Dev convenience: random key per process (sessions reset on restart).
            self.jwt_secret = secrets.token_urlsafe(48)
            log.warning("JWT_SECRET not set — using a temporary key. Set it in backend/.env to keep sessions across restarts.")
        if self.auth_provider == "supabase":
            missing = [k for k in ("supabase_url", "supabase_anon_key", "supabase_jwt_secret") if not getattr(self, k)]
            if missing:
                raise ValueError(f"AUTH_PROVIDER=supabase requires: {', '.join(m.upper() for m in missing)}")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def gemini_model_list(self) -> list[str]:
        return [m.strip() for m in self.gemini_models.split(",") if m.strip()]

    @property
    def is_serverless(self) -> bool:
        return bool(os.getenv("VERCEL"))

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def token_secret(self) -> str:
        return self.jwt_secret if self.auth_provider == "local" else self.supabase_jwt_secret


@lru_cache
def get_settings() -> Settings:
    return Settings()
