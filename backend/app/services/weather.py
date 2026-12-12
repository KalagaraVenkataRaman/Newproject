"""Weather via Open-Meteo (no API key). Free for non-commercial use; a commercial
deployment needs an Open-Meteo subscription or another provider — swap fetch_raw().

Advice is rule-based and limited to spraying/irrigation/field-work timing.
It never predicts disease outbreaks.
"""

from __future__ import annotations

import time
from datetime import UTC, datetime

import httpx

from app.core.config import Settings
from app.core.errors import AppError
from app.schemas.app import WeatherAdvice, WeatherDay, WeatherResponse

_cache: dict[tuple[float, float], tuple[float, WeatherResponse]] = {}

# WMO weather interpretation codes → short label
WMO = {0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog",
       51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
       66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
       80: "Rain showers", 81: "Rain showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail"}


def fetch_raw(lat: float, lon: float, settings: Settings, client: httpx.Client | None = None) -> dict:
    params = {
        "latitude": lat, "longitude": lon, "timezone": "auto", "forecast_days": 5, "wind_speed_unit": "kmh",
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
    }
    c = client or httpx.Client(timeout=10)
    try:
        r = c.get(settings.weather_provider_url, params=params)
        r.raise_for_status()
        return r.json()
    except httpx.HTTPError:
        raise AppError(503, "weather_unavailable", "Weather service is unreachable right now. Please try again later.")


def build_advice(temp: float | None, humidity: float | None, wind: float | None, days: list[WeatherDay]) -> list[WeatherAdvice]:
    out: list[WeatherAdvice] = []
    today = days[0] if days else None
    if today and ((today.rain_probability or 0) >= 60 or (today.rain_mm or 0) >= 5):
        out.append(WeatherAdvice(level="caution", title="Rain likely today",
                                 detail="Postpone spraying — rain can wash sprays off leaves. Check field drainage."))
    if wind is not None and wind >= 15:
        out.append(WeatherAdvice(level="caution", title="Windy conditions",
                                 detail="Avoid spraying now; wind causes drift onto neighbouring fields and people."))
    if temp is not None and temp >= 38:
        out.append(WeatherAdvice(level="caution", title="High heat",
                                 detail="Irrigate early morning or evening, and avoid field work in the afternoon."))
    if humidity is not None and humidity >= 85:
        out.append(WeatherAdvice(level="info", title="Very humid",
                                 detail="Leaves stay wet longer in humid weather. Walk your field and look closely at lower leaves."))
    dry_days = sum(1 for d in days[:5] if (d.rain_mm or 0) < 1)
    if len(days) >= 5 and dry_days == 5 and (temp or 0) >= 30:
        out.append(WeatherAdvice(level="info", title="Dry week ahead", detail="No meaningful rain forecast for 5 days — plan irrigation."))
    if not out:
        out.append(WeatherAdvice(level="info", title="Good conditions for field work",
                                 detail="No weather warnings for today. Spray only when there is little wind and no rain expected."))
    return out


def get_weather(lat: float, lon: float, settings: Settings, client: httpx.Client | None = None) -> WeatherResponse:
    key = (round(lat, 2), round(lon, 2))
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < settings.weather_cache_minutes * 60:
        return hit[1]
    raw = fetch_raw(*key, settings=settings, client=client)
    cur, d = raw.get("current", {}), raw.get("daily", {})
    days = [
        WeatherDay(date=dt, temp_max_c=_at(d, "temperature_2m_max", i), temp_min_c=_at(d, "temperature_2m_min", i),
                   rain_mm=_at(d, "precipitation_sum", i),
                   rain_probability=(int(p) if (p := _at(d, "precipitation_probability_max", i)) is not None else None))
        for i, dt in enumerate(d.get("time", []))
    ]
    temp, hum, wind = cur.get("temperature_2m"), cur.get("relative_humidity_2m"), cur.get("wind_speed_10m")
    res = WeatherResponse(
        provider="Open-Meteo", fetched_at=datetime.now(UTC), latitude=key[0], longitude=key[1],
        temperature_c=temp, humidity_pct=hum, wind_kmh=wind, precipitation_mm=cur.get("precipitation"),
        condition=WMO.get(cur.get("weather_code"), "—"), daily=days, advice=build_advice(temp, hum, wind, days),
    )
    _cache[key] = (time.time(), res)
    return res


def _at(d: dict, k: str, i: int):
    arr = d.get(k) or []
    return arr[i] if i < len(arr) else None
