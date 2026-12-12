"""ORM models. Table and column names mirror database/migrations/001_initial_schema.sql
so the same code runs on local SQLite and on Supabase Postgres.

Local-only tables (prefixed local_) exist only when AUTH_PROVIDER=local.
"""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, Boolean, DateTime, Enum, ForeignKey, Integer, Numeric, SmallInteger, String, Text, Uuid, func
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


def pg_enum(*values: str, name: str) -> Enum:
    # native Postgres enum on Supabase (type created by the migration); VARCHAR on SQLite.
    return Enum(*values, name=name, native_enum=True, create_type=False, validate_strings=True)


TextList = JSON().with_variant(ARRAY(Text), "postgresql")

USER_ROLE = pg_enum("farmer", "expert", "admin", name="user_role")
APP_LANGUAGE = pg_enum("en", "hi", "te", name="app_language")
REPORT_STATUS = pg_enum("processing", "completed", "uncertain", "rejected", "failed", name="report_status")
CONFIDENCE_BAND = pg_enum("likely", "possible", "unsure", name="confidence_band")
NOTIFICATION_KIND = pg_enum("diagnosis", "weather", "consultation", "system", "tip", name="notification_kind")


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Profile(TimestampMixin, Base):
    __tablename__ = "profiles"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str | None] = mapped_column(String(320), unique=True)
    full_name: Mapped[str | None] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(USER_ROLE, default="farmer")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    farmer: Mapped["FarmerProfile | None"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class FarmerProfile(TimestampMixin, Base):
    __tablename__ = "farmer_profiles"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), unique=True)
    phone: Mapped[str | None] = mapped_column(String(20))
    village: Mapped[str | None] = mapped_column(String(120))
    district: Mapped[str | None] = mapped_column(String(120))
    state: Mapped[str | None] = mapped_column(String(120))
    pincode: Mapped[str | None] = mapped_column(String(6))
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(8, 5))
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(8, 5))
    preferred_language: Mapped[str] = mapped_column(APP_LANGUAGE, default="en")
    farm_size_acres: Mapped[Decimal | None] = mapped_column(Numeric(8, 2))
    farming_interests: Mapped[list[str]] = mapped_column(TextList, default=list)

    user: Mapped[Profile] = relationship(back_populates="farmer")


class Crop(TimestampMixin, Base):
    __tablename__ = "crops"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(60), unique=True)
    name_en: Mapped[str] = mapped_column(String(120))
    name_hi: Mapped[str | None] = mapped_column(String(120))
    name_te: Mapped[str | None] = mapped_column(String(120))
    scientific_name: Mapped[str | None] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class DiagnosisReport(TimestampMixin, Base):
    __tablename__ = "diagnosis_reports"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    crop_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("crops.id", ondelete="SET NULL"))
    image_path: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(REPORT_STATUS, default="processing")
    confidence_band: Mapped[str | None] = mapped_column(CONFIDENCE_BAND)
    top_confidence: Mapped[Decimal | None] = mapped_column(Numeric(5, 4))
    message: Mapped[str | None] = mapped_column(Text)
    analysis: Mapped[dict | None] = mapped_column(JSON().with_variant(JSONB, "postgresql"))  # full structured result

    crop: Mapped[Crop | None] = relationship()
    predictions: Mapped[list["DiagnosisPrediction"]] = relationship(cascade="all, delete-orphan", order_by="DiagnosisPrediction.rank")


class DiagnosisPrediction(TimestampMixin, Base):
    __tablename__ = "diagnosis_predictions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    report_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("diagnosis_reports.id", ondelete="CASCADE"))
    model_label: Mapped[str] = mapped_column(String(120))
    probability: Mapped[Decimal] = mapped_column(Numeric(5, 4))
    rank: Mapped[int] = mapped_column(SmallInteger)


class Notification(TimestampMixin, Base):
    __tablename__ = "notifications"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(NOTIFICATION_KIND)
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str | None] = mapped_column(Text)
    link: Mapped[str | None] = mapped_column(String(300))
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


# ---------------- local auth only ----------------
class LocalCredential(TimestampMixin, Base):
    __tablename__ = "local_credentials"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class LocalPasswordReset(TimestampMixin, Base):
    __tablename__ = "local_password_resets"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


LOCAL_ONLY_TABLES = [LocalCredential.__table__, LocalPasswordReset.__table__]
