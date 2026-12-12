"""Local-mode bootstrap: create tables in SQLite and seed the 15 crops.

On Supabase, tables come from database/migrations — this only creates the
local_* auth tables if AUTH_PROVIDER=local is (unusually) pointed at Postgres.
"""

import logging

from sqlalchemy import select

from app.core.config import get_settings
from app.database.session import get_engine, get_sessionmaker
from app.models.entities import LOCAL_ONLY_TABLES, Base, Crop

log = logging.getLogger("agrismart")

INITIAL_CROPS = [
    ("rice", "Rice / Paddy", "धान", "వరి", "Oryza sativa"),
    ("tomato", "Tomato", "टमाटर", "టమాటా", "Solanum lycopersicum"),
    ("chilli", "Chilli", "मिर्च", "మిరప", "Capsicum annuum"),
    ("cotton", "Cotton", "कपास", "పత్తి", "Gossypium hirsutum"),
    ("papaya", "Papaya", "पपीता", "బొప్పాయి", "Carica papaya"),
    ("mango", "Mango", "आम", "మామిడి", "Mangifera indica"),
    ("banana", "Banana", "केला", "అరటి", "Musa spp."),
    ("potato", "Potato", "आलू", "బంగాళాదుంప", "Solanum tuberosum"),
    ("wheat", "Wheat", "गेहूँ", "గోధుమ", "Triticum aestivum"),
    ("maize", "Maize", "मक्का", "మొక్కజొన్న", "Zea mays"),
    ("groundnut", "Groundnut", "मूंगफली", "వేరుశనగ", "Arachis hypogaea"),
    ("sugarcane", "Sugarcane", "गन्ना", "చెరకు", "Saccharum officinarum"),
    ("soybean", "Soybean", "सोयाबीन", "సోయాబీన్", "Glycine max"),
    ("grapes", "Grapes", "अंगूर", "ద్రాక్ష", "Vitis vinifera"),
    ("onion", "Onion", "प्याज", "ఉల్లిపాయ", "Allium cepa"),
]


def init_db() -> None:
    s = get_settings()
    engine = get_engine()
    if s.is_sqlite:
        Base.metadata.create_all(engine)
        with get_sessionmaker()() as db:
            existing = set(db.scalars(select(Crop.slug)))
            new = [Crop(slug=sl, name_en=en, name_hi=hi, name_te=te, scientific_name=sci)
                   for sl, en, hi, te, sci in INITIAL_CROPS if sl not in existing]
            if new:
                db.add_all(new)
                db.commit()
                log.info("Seeded %d crops", len(new))
    elif s.auth_provider == "local":
        Base.metadata.create_all(engine, tables=LOCAL_ONLY_TABLES)
