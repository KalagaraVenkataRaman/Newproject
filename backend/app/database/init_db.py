"""Bootstrap for AUTH_PROVIDER=local: create tables (SQLite or a plain Postgres
such as Neon) and seed the 15 crops. Idempotent — safe on every start.

AUTH_PROVIDER=supabase: tables come from database/migrations (with RLS), so
nothing is created here.
"""

import logging

from sqlalchemy import Enum, inspect, select, text

from app.core.config import get_settings
from app.database.session import get_engine, get_sessionmaker
from app.models.entities import Base, Crop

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
    if s.auth_provider != "local":
        return
    engine = get_engine()
    if engine.dialect.name == "postgresql":
        # Native enum types are declared create_type=False (the Supabase migration owns
        # them); on a plain Postgres create any that are missing first.
        seen = set()
        for table in Base.metadata.sorted_tables:
            for col in table.columns:
                if isinstance(col.type, Enum) and col.type.name not in seen:
                    seen.add(col.type.name)
                    col.type.create(engine, checkfirst=True)
    Base.metadata.create_all(engine, checkfirst=True)
    _add_missing_columns(engine)
    with get_sessionmaker()() as db:
        existing = set(db.scalars(select(Crop.slug)))
        new = [Crop(slug=sl, name_en=en, name_hi=hi, name_te=te, scientific_name=sci)
               for sl, en, hi, te, sci in INITIAL_CROPS if sl not in existing]
        if new:
            db.add_all(new)
            db.commit()
            log.info("Seeded %d crops", len(new))


# Columns added after first release. create_all() never alters existing tables, so add them here.
ADDED_COLUMNS = [("diagnosis_reports", "analysis", {"postgresql": "JSONB", "sqlite": "JSON"})]


def _add_missing_columns(engine) -> None:
    insp = inspect(engine)
    with engine.begin() as conn:
        for table, column, types in ADDED_COLUMNS:
            if column not in {c["name"] for c in insp.get_columns(table)}:
                conn.execute(text(f'ALTER TABLE {table} ADD COLUMN {column} {types.get(engine.dialect.name, "JSON")}'))
                log.info("Added column %s.%s", table, column)
