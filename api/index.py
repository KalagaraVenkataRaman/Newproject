"""Vercel entry point for the FastAPI backend (Vercel project "agrismart-api", root = repo root).

The website itself is a separate Vercel project with root directory `frontend/`.
"""
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND))

from main import app  # noqa: E402,F401  — Vercel serves this ASGI app
