from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.database.session import get_db
from app.models.entities import Crop
from app.schemas.app import CropOut
from app.services.ml import get_registry

router = APIRouter(prefix="/crops", tags=["crops"])


def to_crop_out(c: Crop) -> CropOut:
    model = get_registry().disease_model_for(c.slug)
    return CropOut(
        id=c.id, slug=c.slug, name_en=c.name_en, name_hi=c.name_hi, name_te=c.name_te,
        scientific_name=c.scientific_name, ai_detection_available=model is not None,
        model_version=model.version_str if model else None,
    )


@router.get("", response_model=list[CropOut], summary="List active crops with AI-detection availability")
def list_crops(db: Session = Depends(get_db)):
    return [to_crop_out(c) for c in db.scalars(select(Crop).where(Crop.is_active).order_by(Crop.name_en))]


@router.get("/{slug}", response_model=CropOut, summary="Get one crop by slug")
def get_crop(slug: str, db: Session = Depends(get_db)):
    c = db.scalar(select(Crop).where(Crop.slug == slug, Crop.is_active))
    if not c:
        raise AppError(404, "not_found", "Crop not found.")
    return to_crop_out(c)
