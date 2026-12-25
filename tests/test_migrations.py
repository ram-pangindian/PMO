from __future__ import annotations

import re
import sqlite3
from pathlib import Path

import pytest

from app.core.config import BASE_DIR, MIGRATIONS_DIR
from app.core.database import get_connection, init_db


def test_schema_migrations_idempotent_on_fresh_and_existing_db(tmp_path: Path):
    db_file = tmp_path / "pmo_test.db"
    expected_migrations = sorted(p.name for p in MIGRATIONS_DIR.glob("*.sql"))
    assert "001_projects.sql" in expected_migrations
    assert "002_resources.sql" in expected_migrations
    assert "003_project_status_history.sql" in expected_migrations

    # 1. Fresh DB: running init_db twice records all migrations exactly once
    init_db(db_file)
    init_db(db_file)

    conn = get_connection(db_file)
    try:
        rows = conn.execute("SELECT filename FROM schema_migrations ORDER BY filename").fetchall()
        assert [r["filename"] for r in rows] == expected_migrations

        # Simulate pre-CR-005 existing DB with data but no schema_migrations table
        conn.execute(
            "INSERT INTO client_engagements (id, name, normalized_name, created_at) VALUES ('e1', 'Acme', 'acme', '2026-01-01')"
        )
        conn.execute("DROP TABLE schema_migrations")
        conn.commit()
    finally:
        conn.close()

    # 2. Existing pre-CR-005 DB: init_db recreates schema_migrations and preserves existing data
    init_db(db_file)
    conn = get_connection(db_file)
    try:
        rows = conn.execute("SELECT filename FROM schema_migrations ORDER BY filename").fetchall()
        assert [r["filename"] for r in rows] == expected_migrations
        eng = conn.execute("SELECT name FROM client_engagements WHERE id = 'e1'").fetchone()
        assert eng["name"] == "Acme"
    finally:
        conn.close()


def test_non_idempotent_second_migration_runs_strictly_once_and_broken_rolls_back(tmp_path: Path):
    db_file = tmp_path / "pmo_mig.db"
    mig_dir = tmp_path / "migrations"
    mig_dir.mkdir()

    # Copy baseline 001_projects.sql
    (mig_dir / "001_projects.sql").write_text(
        (MIGRATIONS_DIR / "001_projects.sql").read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    # Add non-idempotent 002 migration (ALTER TABLE fails if executed twice)
    (mig_dir / "002_add_tag.sql").write_text(
        "ALTER TABLE projects ADD COLUMN custom_tag TEXT DEFAULT 'v2';\n",
        encoding="utf-8",
    )

    init_db(db_file, migrations_dir=mig_dir)
    # Second call must NOT re-execute 002_add_tag.sql
    init_db(db_file, migrations_dir=mig_dir)

    conn = get_connection(db_file)
    try:
        applied = [
            r["filename"]
            for r in conn.execute(
                "SELECT filename FROM schema_migrations ORDER BY filename"
            ).fetchall()
        ]
        assert applied == ["001_projects.sql", "002_add_tag.sql"]
    finally:
        conn.close()

    # Add a failing 003 migration: partial DDL must roll back and NOT be recorded
    (mig_dir / "003_broken.sql").write_text(
        "CREATE TABLE should_rollback (id TEXT PRIMARY KEY);\nINVALID SQL SYNTAX HERE;\n",
        encoding="utf-8",
    )
    with pytest.raises(sqlite3.Error):
        init_db(db_file, migrations_dir=mig_dir)

    conn = get_connection(db_file)
    try:
        applied = [
            r["filename"]
            for r in conn.execute(
                "SELECT filename FROM schema_migrations ORDER BY filename"
            ).fetchall()
        ]
        assert "003_broken.sql" not in applied
        tbl = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='should_rollback'"
        ).fetchone()
        assert tbl is None
    finally:
        conn.close()


def test_zero_cross_module_imports_in_core_and_shared():
    # AC-1: app/core/* must never import from app.modules
    for py_file in (BASE_DIR / "app" / "core").rglob("*.py"):
        text = py_file.read_text(encoding="utf-8")
        assert "app.modules" not in text, f"Inverted backend import in {py_file}"

    # AC-1: static/js/shared/* must never import from modules/
    for js_file in (BASE_DIR / "static" / "js" / "shared").rglob("*.js"):
        text = js_file.read_text(encoding="utf-8")
        imports = re.findall(r"""from\s+['"]([^'"]+)['"]""", text)
        for imp in imports:
            assert "modules/" not in imp, f"Inverted frontend import '{imp}' in {js_file}"


def test_003_status_history_backfill_idempotency_and_cascade(tmp_path: Path):
    # CR-012 T-02: pre-CR-012 projects receive exactly 1 baseline history row, idempotent & cascading
    db_file = tmp_path / "pmo_cr012.db"
    mig_dir = tmp_path / "migrations"
    mig_dir.mkdir()
    (mig_dir / "001_projects.sql").write_text(
        (MIGRATIONS_DIR / "001_projects.sql").read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    init_db(db_file, migrations_dir=mig_dir)

    conn = get_connection(db_file)
    try:
        conn.execute(
            "INSERT INTO client_engagements (id, name, normalized_name, created_at) "
            "VALUES ('eng-1', 'Legacy Co', 'legacy co', '2026-01-01T00:00:00+00:00')"
        )
        conn.execute(
            """
            INSERT INTO projects (
                id, project_code, project_name, technology, sbu, client_engagement_id,
                charging_type, project_owner, status, rag_health,
                planned_start_date, planned_end_date, progress_percent, created_at, updated_at
            ) VALUES (
                'proj-legacy', 'LEG-01', 'Legacy Project', 'Web', 'CBPS', 'eng-1',
                'Chargeback', 'Owner', 'On Hold', 'Amber',
                '2026-10-01', '2027-03-31', 25, '2026-02-10T08:00:00+00:00', '2026-02-10T08:00:00+00:00'
            )
            """
        )
        conn.commit()
    finally:
        conn.close()

    # Apply 003 migration twice (even if schema_migrations is cleared)
    (mig_dir / "003_project_status_history.sql").write_text(
        (MIGRATIONS_DIR / "003_project_status_history.sql").read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    init_db(db_file, migrations_dir=mig_dir)
    init_db(db_file, migrations_dir=mig_dir)

    conn = get_connection(db_file)
    try:
        rows = conn.execute(
            "SELECT from_status, to_status, changed_at FROM project_status_history WHERE project_id = 'proj-legacy'"
        ).fetchall()
        assert len(rows) == 1
        assert rows[0]["from_status"] is None
        assert rows[0]["to_status"] == "On Hold"
        assert rows[0]["changed_at"] == "2026-02-10T08:00:00+00:00"

        # ON DELETE CASCADE removes status history rows when project is deleted
        conn.execute("DELETE FROM projects WHERE id = 'proj-legacy'")
        conn.commit()
        remaining = conn.execute(
            "SELECT COUNT(*) AS cnt FROM project_status_history WHERE project_id = 'proj-legacy'"
        ).fetchone()["cnt"]
        assert remaining == 0
    finally:
        conn.close()
