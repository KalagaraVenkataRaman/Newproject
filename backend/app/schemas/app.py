import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel


def _as_utc(v: datetime | None) -> datetime | None:
    # SQLite returns naive datetimes (stored in UTC). Without a zone the browser
    # would read them as local time — e.g. 5½ hours off in India.
    if v is not None and v.tzinfo is None:
        return v.replace(tzinfo=UTC)
    return v


UTCDateTime = Annotated[datetime, AfterValidator(_as_utc)]


class CropOut(BaseModel):
    id: uuid.UUID
    slug: str
    name_en: str
    name_hi: str | None
    name_te: str | None
    scientific_name: str | None
    ai_detection_available: bool
    model_version: str | None = None


class NotificationOut(BaseModel):
    id: uuid.UUID
    kind: str
    title: str
    body: str | None
    link: str | None
    read_at: UTCDateTime | None
    created_at: UTCDateTime


class RecentReport(BaseModel):
    id: uuid.UUID
    crop_name: str | None
    status: str
    confidence_band: str | None
    top_label: str | None
    created_at: UTCDateTime


class CountItem(BaseModel):
    key: str
    label: str
    count: int


class DashboardResponse(BaseModel):
    total_reports: int
    reports_this_month: int
    by_status: list[CountItem]
    by_crop: list[CountItem]
    recent_reports: list[RecentReport]
    unread_notifications: int
    notifications: list[NotificationOut]
    ai_supported_crops: int
    total_crops: int


class WeatherDay(BaseModel):
    date: str
    temp_max_c: float | None
    temp_min_c: float | None
    rain_mm: float | None
    rain_probability: int | None


class WeatherAdvice(BaseModel):
    level: Literal["info", "caution"]
    title: str
    detail: str


class WeatherResponse(BaseModel):
    provider: str
    fetched_at: UTCDateTime
    latitude: float
    longitude: float
    temperature_c: float | None
    humidity_pct: float | None
    wind_kmh: float | None
    precipitation_mm: float | None
    condition: str
    daily: list[WeatherDay]
    advice: list[WeatherAdvice]


class QualityOut(BaseModel):
    width: int
    height: int
    blur_score: float
    brightness: float
    passed: bool
    problems: list[str]


class ConditionOut(BaseModel):
    name: str
    name_en: str
    likelihood: Literal["likely", "possible", "unlikely"]
    reasoning: str


class AnalysisOut(BaseModel):
    engine: str                      # e.g. "gemini-3.8-flash (experimental)"
    is_plant: bool
    crop_matches: bool
    detected_crop: str | None
    image_issue: str | None
    summary: str
    overall_confidence: Literal["likely", "possible", "unsure"]
    possible_conditions: list[ConditionOut]
    visible_symptoms: list[str]
    recommended_checks: list[str]
    management: list[str]
    prevention: list[str]
    chemical_note: str
    when_to_get_expert: str
    language: str


class DetectResponse(BaseModel):
    status: Literal["rejected", "model_unavailable", "completed"]
    message: str
    crop: CropOut
    quality: QualityOut
    analysis: AnalysisOut | None = None
    report_id: uuid.UUID | None = None
