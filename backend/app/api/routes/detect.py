"""POST /api/detect — image validation and quality gate are live.

Disease inference is wired in Phase 4 once a validated model exists. Until then
the endpoint honestly returns status="model_unavailable" (never a guess).
"""

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import get_current_profile
from app.database.session import get_db
from app.models.entities import Crop, Profile
from app.api.routes.crops import to_crop_out
from app.schemas.app import DetectResponse, QualityOut
from app.services.ml import assess_quality, decode_image, get_registry

router = APIRouter(tags=["detection"])

# Magic-byte sniffing — the browser-supplied content type is not trusted.
SIGNATURES = {b"\xff\xd8\xff": "image/jpeg", b"\x89PNG\r\n\x1a\n": "image/png"}


def sniff(head: bytes) -> str | None:
    for sig, mime in SIGNATURES.items():
        if head.startswith(sig):
            return mime
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.post("/detect", response_model=DetectResponse, summary="Check a crop photo and run disease detection")
@limiter.limit(get_settings().rate_limit_detect)
async def detect(
    request: Request,
    image: UploadFile = File(...),
    crop_slug: str = Form(..., max_length=60),
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
    s: Settings = Depends(get_settings),
):
    crop = db.scalar(select(Crop).where(Crop.slug == crop_slug, Crop.is_active))
    if not crop:
        raise AppError(422, "unknown_crop", "Please choose a crop from the list.")

    data = await image.read(s.max_upload_bytes + 1)
    if len(data) > s.max_upload_bytes:
        raise AppError(413, "file_too_large", f"Photo is larger than {s.max_upload_mb} MB. Please use a smaller photo.")
    if not data:
        raise AppError(422, "empty_file", "The uploaded file is empty.")
    if sniff(data[:16]) is None:
        raise AppError(415, "unsupported_type", "Only JPEG, PNG or WebP photos are supported.")
    try:
        img = decode_image(data)
    except ValueError:
        raise AppError(422, "unreadable_image", "We couldn't read this photo. Please take it again.")

    q = assess_quality(img)
    quality = QualityOut(width=q.width, height=q.height, blur_score=round(q.blur_score, 1),
                         brightness=round(q.brightness, 1), passed=q.passed, problems=q.problems)
    crop_out = to_crop_out(crop)

    if not q.passed:
        return DetectResponse(status="rejected", message="This photo can't be analysed reliably. Please retake it.", crop=crop_out, quality=quality)

    if get_registry().disease_model_for(crop.slug) is None:
        return DetectResponse(
            status="model_unavailable",
            message=(f"Your photo passed the quality check, but AI disease detection for {crop.name_en} is not available yet — "
                     "no model has passed validation for this crop. You can ask an agricultural expert instead."),
            crop=crop_out, quality=quality,
        )

    # Phase 4: preprocess → ONNX inference → calibrate → store report + predictions.
    raise AppError(501, "inference_not_implemented", "Disease inference is being enabled. Please try again later.")
