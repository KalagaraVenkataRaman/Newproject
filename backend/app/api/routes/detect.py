"""POST /api/detect — validate photo → quality gate → analysis → save report.

Analysis engine, in order of preference:
  1. a validated, trained AgriSmart model for the crop (Phase 4/5; not shipped yet);
  2. experimental vision-AI analysis (Gemini) when GEMINI_API_KEY is set;
  3. otherwise an honest "model_unavailable" — never a guess.
Photos are analysed in memory and NOT stored by AgriSmart.
"""

import logging

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.routes.crops import to_crop_out
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import get_current_profile
from app.database.session import get_db
from app.models.entities import Crop, DiagnosisReport, Notification, Profile
from app.schemas.app import AnalysisOut, DetectResponse, QualityOut
from app.services.ml import assess_quality, decode_image, get_registry
from app.services.vision import analyse_photo

router = APIRouter(tags=["detection"])
log = logging.getLogger("agrismart.detect")

# Magic-byte sniffing — the browser-supplied content type is not trusted.
SIGNATURES = {b"\xff\xd8\xff": "image/jpeg", b"\x89PNG\r\n\x1a\n": "image/png"}


def sniff(head: bytes) -> str | None:
    for sig, mime in SIGNATURES.items():
        if head.startswith(sig):
            return mime
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.post("/detect", response_model=DetectResponse, summary="Check a crop photo and analyse it")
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
    mime = sniff(data[:16])
    if mime is None:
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

    if get_registry().disease_model_for(crop.slug) is not None:
        # Phase 4: preprocess → ONNX inference → calibrate → store report + predictions.
        raise AppError(501, "inference_not_implemented", "Disease inference is being enabled. Please try again later.")

    if not s.gemini_api_key:
        return DetectResponse(
            status="model_unavailable",
            message=(f"Your photo passed the quality check, but AI disease detection for {crop.name_en} is not available yet — "
                     "no model has passed validation for this crop. You can ask an agricultural expert instead."),
            crop=crop_out, quality=quality,
        )

    language = profile.farmer.preferred_language if profile.farmer else "en"
    result = analyse_photo(data, mime, crop.name_en, language, s)
    a = result.data
    analysis = AnalysisOut(engine=f"{result.model} (experimental)", **a)

    if not a["is_plant"]:
        return DetectResponse(status="rejected", crop=crop_out, quality=quality, analysis=analysis,
                              message="This doesn't look like a crop photo. Please photograph the affected leaf, stem or fruit.")

    top = a["possible_conditions"][0] if a["possible_conditions"] else None
    status = "completed" if a["overall_confidence"] == "likely" else "uncertain"
    report = DiagnosisReport(
        user_id=profile.id, crop_id=crop.id, image_path="not_stored", status=status,
        confidence_band=a["overall_confidence"], top_confidence=None,  # no fake numeric confidence
        message=top["name_en"] if top else None, analysis={**a, "engine": analysis.engine},
    )
    db.add(report)
    db.flush()
    db.add(Notification(user_id=profile.id, kind="diagnosis", title=f"{crop.name_en} photo analysed",
                        body=(f"Possible issue: {top['name_en']}" if top else "See your result.") , link="/detect"))
    db.commit()
    log.info("Report %s: crop=%s engine=%s band=%s top=%s", report.id, crop.slug, result.model,
             a["overall_confidence"], top["name_en"] if top else None)

    msg = a["summary"] or "Analysis complete."
    if not a["crop_matches"]:
        msg = f"This may not be {crop.name_en}" + (f" — it looks like {a['detected_crop']}." if a["detected_crop"] else ".") + " " + msg
    return DetectResponse(status="completed", message=msg, crop=crop_out, quality=quality, analysis=analysis, report_id=report.id)
