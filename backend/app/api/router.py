from fastapi import APIRouter

from app.api.routes import auth, crops, dashboard, detect, health, weather

api_router = APIRouter(prefix="/api")
for r in (health, auth, crops, dashboard, weather, detect):
    api_router.include_router(r.router)

# Phase 3/6 adds: diagnoses (history), diseases, admin. Phase 7: assistant.
