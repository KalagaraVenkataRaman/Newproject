from decimal import Decimal

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.rate_limit import limiter
from app.core.security import get_current_profile
from app.database.session import get_db
from app.models.entities import FarmerProfile, Profile
from app.schemas.auth import (
    FarmerProfileOut, ForgotPasswordRequest, LoginRequest, MeResponse, MessageResponse,
    ProfileUpdate, RegisterRequest, ResetPasswordRequest, TokenResponse,
)
from app.services.auth_service import get_auth_provider

router = APIRouter(prefix="/auth", tags=["auth"])
_auth_limit = get_settings().rate_limit_auth


def _f(v: Decimal | None) -> float | None:
    return float(v) if v is not None else None


def to_me(p: Profile) -> MeResponse:
    f = p.farmer
    farmer = FarmerProfileOut(
        phone=f.phone, village=f.village, district=f.district, state=f.state, pincode=f.pincode,
        latitude=_f(f.latitude), longitude=_f(f.longitude), preferred_language=f.preferred_language,
        farm_size_acres=_f(f.farm_size_acres), farming_interests=list(f.farming_interests or []),
    ) if f else FarmerProfileOut()
    checks = [p.full_name, farmer.district or farmer.village, farmer.state, farmer.latitude is not None,
              farmer.farming_interests, farmer.phone]
    completion = round(100 * sum(bool(c) for c in checks) / len(checks))
    return MeResponse(id=p.id, email=p.email, full_name=p.full_name, role=p.role, farmer=farmer, profile_completion=completion)


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, summary="Create a farmer account")
@limiter.limit(_auth_limit)
def register(request: Request, body: RegisterRequest, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    return get_auth_provider(s).register(db, body)


@router.post("/login", response_model=TokenResponse, summary="Sign in with email and password")
@limiter.limit(_auth_limit)
def login(request: Request, body: LoginRequest, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    return get_auth_provider(s).login(db, body.email, body.password)


@router.post("/forgot-password", response_model=MessageResponse, status_code=202, summary="Send a password reset link")
@limiter.limit(_auth_limit)
def forgot_password(request: Request, body: ForgotPasswordRequest, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    get_auth_provider(s).request_password_reset(db, body.email)
    return MessageResponse(message="If an account exists for this email, a reset link has been sent.")


@router.post("/reset-password", response_model=MessageResponse, summary="Set a new password using a reset token")
@limiter.limit(_auth_limit)
def reset_password(request: Request, body: ResetPasswordRequest, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    get_auth_provider(s).reset_password(db, body.token, body.password)
    return MessageResponse(message="Your password has been updated. You can sign in now.")


@router.get("/me", response_model=MeResponse, summary="Current user's profile")
def me(profile: Profile = Depends(get_current_profile)):
    return to_me(profile)


@router.patch("/me", response_model=MeResponse, summary="Update the current user's profile")
def update_me(body: ProfileUpdate, profile: Profile = Depends(get_current_profile), db: Session = Depends(get_db)):
    data = body.model_dump(exclude_unset=True)
    if "full_name" in data and data["full_name"]:
        profile.full_name = " ".join(data.pop("full_name").split())
    else:
        data.pop("full_name", None)
    farmer = profile.farmer
    if farmer is None:
        farmer = FarmerProfile(user_id=profile.id, farming_interests=[])
        db.add(farmer)
        profile.farmer = farmer
    for k, v in data.items():
        if k in ("latitude", "longitude", "farm_size_acres") and v is not None:
            v = Decimal(str(round(v, 5 if k != "farm_size_acres" else 2)))
        setattr(farmer, k, v)
    db.commit()
    db.refresh(profile)
    return to_me(profile)
