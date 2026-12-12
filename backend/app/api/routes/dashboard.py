import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.core.security import get_current_profile
from app.database.session import get_db
from app.models.entities import Crop, DiagnosisReport, Notification, Profile
from app.schemas.app import CountItem, DashboardResponse, NotificationOut, RecentReport
from app.services.ml import get_registry

router = APIRouter(tags=["dashboard"])

STATUS_LABELS = {"completed": "Diagnosed", "uncertain": "Uncertain", "rejected": "Photo rejected",
                 "failed": "Failed", "processing": "Processing"}


def _notif(n: Notification) -> NotificationOut:
    return NotificationOut(id=n.id, kind=n.kind, title=n.title, body=n.body, link=n.link, read_at=n.read_at, created_at=n.created_at)


@router.get("/dashboard", response_model=DashboardResponse, summary="Signed-in farmer's dashboard data")
def dashboard(profile: Profile = Depends(get_current_profile), db: Session = Depends(get_db)):
    uid = profile.id
    mine = DiagnosisReport.user_id == uid
    total = db.scalar(select(func.count()).select_from(DiagnosisReport).where(mine)) or 0
    month_start = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    this_month = db.scalar(select(func.count()).select_from(DiagnosisReport).where(mine, DiagnosisReport.created_at >= month_start)) or 0

    by_status = [CountItem(key=s, label=STATUS_LABELS.get(s, s), count=n)
                 for s, n in db.execute(select(DiagnosisReport.status, func.count()).where(mine).group_by(DiagnosisReport.status))]
    by_crop = [CountItem(key=slug, label=name, count=n) for slug, name, n in db.execute(
        select(Crop.slug, Crop.name_en, func.count()).select_from(DiagnosisReport).join(Crop, Crop.id == DiagnosisReport.crop_id)
        .where(mine).group_by(Crop.slug, Crop.name_en).order_by(func.count().desc()).limit(6))]

    recent = db.scalars(select(DiagnosisReport).where(mine).options(selectinload(DiagnosisReport.crop), selectinload(DiagnosisReport.predictions))
                        .order_by(DiagnosisReport.created_at.desc()).limit(5))
    recent_out = [RecentReport(id=r.id, crop_name=r.crop.name_en if r.crop else None, status=r.status,
                               confidence_band=r.confidence_band,
                               top_label=r.predictions[0].model_label if r.predictions else r.message, created_at=r.created_at) for r in recent]

    unread = db.scalar(select(func.count()).select_from(Notification).where(Notification.user_id == uid, Notification.read_at.is_(None))) or 0
    notes = db.scalars(select(Notification).where(Notification.user_id == uid).order_by(Notification.created_at.desc()).limit(5))
    total_crops = db.scalar(select(func.count()).select_from(Crop).where(Crop.is_active)) or 0

    return DashboardResponse(
        total_reports=total, reports_this_month=this_month, by_status=by_status, by_crop=by_crop,
        recent_reports=recent_out, unread_notifications=unread, notifications=[_notif(n) for n in notes],
        ai_supported_crops=len(get_registry().supported_crops()), total_crops=total_crops,
    )


@router.get("/notifications", response_model=list[NotificationOut], tags=["notifications"])
def list_notifications(profile: Profile = Depends(get_current_profile), db: Session = Depends(get_db)):
    q = select(Notification).where(Notification.user_id == profile.id).order_by(Notification.created_at.desc()).limit(50)
    return [_notif(n) for n in db.scalars(q)]


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut, tags=["notifications"])
def mark_read(notification_id: uuid.UUID, profile: Profile = Depends(get_current_profile), db: Session = Depends(get_db)):
    n = db.get(Notification, notification_id)
    if not n or n.user_id != profile.id:  # never confirm other users' ids exist
        raise AppError(404, "not_found", "Notification not found.")
    if n.read_at is None:
        n.read_at = datetime.now(UTC)
        db.commit()
    return _notif(n)


@router.post("/notifications/read-all", status_code=204, tags=["notifications"])
def mark_all_read(profile: Profile = Depends(get_current_profile), db: Session = Depends(get_db)):
    db.execute(update(Notification).where(Notification.user_id == profile.id, Notification.read_at.is_(None))
               .values(read_at=datetime.now(UTC)))
    db.commit()
