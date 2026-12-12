from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.database.session import database_configured, ensure_database
from app.schemas.common import HealthResponse

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse, summary="Liveness check")
def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    db = "ok" if ensure_database() else ("not_configured" if not database_configured() else "unavailable")
    return HealthResponse(status="ok", version=settings.api_version, environment=settings.environment,
                          auth_provider=settings.auth_provider, database=db)
