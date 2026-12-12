from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


@lru_cache
def get_engine() -> Engine:
    s = get_settings()
    url = s.database_url
    if url.startswith("postgres://"):  # Supabase/Heroku style → SQLAlchemy psycopg3 driver
        url = "postgresql+psycopg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]

    if s.is_sqlite:
        engine = create_engine(url, connect_args={"check_same_thread": False})

        @event.listens_for(engine, "connect")
        def _fk_on(dbapi_conn, _):  # SQLite ignores FKs unless asked
            dbapi_conn.execute("PRAGMA foreign_keys=ON")
    elif s.is_serverless:
        # Serverless instances freeze between requests; don't hold pooled connections
        # (use the provider's pooled connection string, e.g. Neon "-pooler" host).
        engine = create_engine(url, poolclass=NullPool)
    else:
        engine = create_engine(url, pool_pre_ping=True, pool_size=5, max_overflow=5)
    return engine


@lru_cache
def get_sessionmaker() -> sessionmaker[Session]:
    return sessionmaker(bind=get_engine(), autoflush=False, expire_on_commit=False)


_ready = {"ok": False, "last_try": 0.0}


def database_configured() -> bool:
    s = get_settings()
    # A serverless filesystem is read-only/ephemeral: SQLite there would lose every account.
    return not (s.is_serverless and s.is_sqlite)


def ensure_database() -> bool:
    """Create tables on first use; retry at most every 15 s if the database was unreachable."""
    import logging
    import time

    if _ready["ok"]:
        return True
    if not database_configured() or time.monotonic() - _ready["last_try"] < 15:
        return False
    _ready["last_try"] = time.monotonic()
    try:
        from app.database.init_db import init_db
        init_db()
        _ready["ok"] = True
    except Exception:  # noqa: BLE001 — logged; requests get a clear 503 instead of a crash
        logging.getLogger("agrismart").exception("Database not ready")
    return _ready["ok"]


def get_db() -> Iterator[Session]:
    from app.core.errors import AppError

    if not ensure_database():
        if not database_configured():
            raise AppError(503, "database_not_configured",
                           "The AgriSmart server is still being set up. Please try again in a few minutes.")
        raise AppError(503, "database_unavailable", "Our database is temporarily unavailable. Please try again shortly.")
    db = get_sessionmaker()()
    try:
        yield db
    finally:
        db.close()


def reset_engine_cache() -> None:
    """Tests switch DATABASE_URL between cases."""
    get_sessionmaker.cache_clear()
    get_engine.cache_clear()
    _ready.update(ok=False, last_try=0.0)
