from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from .config import BASE_DIR, DEFAULT_DB_PATH, MIGRATIONS_DIR

MIGRATIONS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
);
"""


def get_db_path() -> Path:
    env_path = os.environ.get("PMO_DB_PATH")
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    path = db_path or get_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: Path | None = None, migrations_dir: Path | None = None) -> None:
    mig_dir = migrations_dir or MIGRATIONS_DIR
    conn = get_connection(db_path)
    try:
        conn.execute(MIGRATIONS_TABLE_SQL)
        conn.commit()

        applied = {
            row["filename"]
            for row in conn.execute("SELECT filename FROM schema_migrations").fetchall()
        }

        for migration_file in sorted(mig_dir.glob("*.sql")):
            fname = migration_file.name
            if fname in applied:
                continue
            sql_text = migration_file.read_text(encoding="utf-8")
            # Run each migration inside an explicit transaction so failures roll back cleanly
            # and are never recorded in schema_migrations.
            conn.isolation_level = None
            try:
                conn.execute("BEGIN")
                for stmt in _split_sql_statements(sql_text):
                    conn.execute(stmt)
                conn.execute(
                    "INSERT INTO schema_migrations (filename, applied_at) VALUES (?, ?)",
                    (fname, datetime.now(timezone.utc).isoformat()),
                )
                conn.execute("COMMIT")
            except Exception:
                if conn.in_transaction:
                    conn.execute("ROLLBACK")
                raise
            finally:
                conn.isolation_level = ""
    finally:
        conn.close()


def _split_sql_statements(sql_text: str) -> list[str]:
    """Split a SQL script into individual statements using sqlite3.complete_statement."""
    statements: list[str] = []
    buf: list[str] = []
    for line in sql_text.splitlines():
        stripped = line.strip()
        if not buf and (not stripped or stripped.startswith("--")):
            continue
        buf.append(line)
        candidate = "\n".join(buf).strip()
        if sqlite3.complete_statement(candidate):
            if candidate.rstrip(";").strip():
                statements.append(candidate)
            buf = []
    tail = "\n".join(buf).strip()
    if tail and tail.rstrip(";").strip():
        statements.append(tail)
    return statements


@contextmanager
def db_transaction(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        conn.execute("BEGIN")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


__all__ = [
    "BASE_DIR",
    "DEFAULT_DB_PATH",
    "get_db_path",
    "get_connection",
    "init_db",
    "db_transaction",
]
