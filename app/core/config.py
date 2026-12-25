from __future__ import annotations

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
DEFAULT_DB_PATH = DATA_DIR / "pmo.db"
UPLOADS_DIR = DATA_DIR / "uploads"
STATIC_DIR = BASE_DIR / "static"
MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
