import re
import uuid
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

Language = Literal["en", "hi", "te"]


def _password_rules(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters.")
    if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("Password must contain letters and numbers.")
    return v


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    preferred_language: Language = "en"

    @field_validator("password")
    @classmethod
    def strong_password(cls, v: str) -> str:
        return _password_rules(v)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Please enter your name.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10, max_length=4096)
    password: str = Field(max_length=128)

    @field_validator("password")
    @classmethod
    def strong_password(cls, v: str) -> str:
        return _password_rules(v)


class TokenResponse(BaseModel):
    access_token: str | None
    token_type: Literal["bearer"] = "bearer"
    expires_in: int | None
    # Supabase projects with email confirmation on return no token at sign-up.
    requires_email_confirmation: bool = False


class MessageResponse(BaseModel):
    message: str


class FarmerProfileOut(BaseModel):
    phone: str | None = None
    village: str | None = None
    district: str | None = None
    state: str | None = None
    pincode: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    preferred_language: Language = "en"
    farm_size_acres: float | None = None
    farming_interests: list[str] = []


class MeResponse(BaseModel):
    id: uuid.UUID
    email: str | None
    full_name: str | None
    role: Literal["farmer", "expert", "admin"]
    farmer: FarmerProfileOut
    profile_completion: int  # 0–100, drives the "complete your profile" prompt


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, pattern=r"^\+?[0-9 ]{7,16}$")
    village: str | None = Field(default=None, max_length=120)
    district: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=120)
    pincode: str | None = Field(default=None, pattern=r"^[1-9][0-9]{5}$")
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    preferred_language: Language | None = None
    farm_size_acres: float | None = Field(default=None, ge=0, le=100000)
    farming_interests: list[str] | None = Field(default=None, max_length=20)

    @field_validator("village", "district", "state", "phone", "pincode", mode="before")
    @classmethod
    def blank_to_none(cls, v: object) -> object:
        if isinstance(v, str):
            v = " ".join(v.split())
            return v or None
        return v

    @field_validator("farming_interests")
    @classmethod
    def clean_interests(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return v
        out = []
        for item in v:
            item = item.strip().lower()
            if not re.fullmatch(r"[a-z0-9-]{2,40}", item):
                raise ValueError("Interests must be short crop identifiers.")
            if item not in out:
                out.append(item)
        return out
