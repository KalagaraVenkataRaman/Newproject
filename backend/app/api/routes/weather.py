from fastapi import APIRouter, Depends, Query

from app.core.config import Settings, get_settings
from app.core.security import get_current_profile
from app.models.entities import Profile
from app.schemas.app import WeatherResponse
from app.services.weather import get_weather

router = APIRouter(tags=["weather"])


@router.get("/weather", response_model=WeatherResponse, summary="Current weather, 5-day outlook and farm-work advice")
def weather(
    lat: float = Query(ge=-90, le=90),
    lon: float = Query(ge=-180, le=180),
    _: Profile = Depends(get_current_profile),
    s: Settings = Depends(get_settings),
):
    return get_weather(lat, lon, s)
