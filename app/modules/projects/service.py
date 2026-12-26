from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.core.database import db_transaction, get_connection
from app.core.errors import AppError
from .domain import (
    build_default_phases,
    calculate_project_progress,
    clean_display_name,
    normalize_engagement_name,
    parse_iso_date,
    project_overlaps_fiscal_year,
)
from .schemas import ProjectUpsertIn


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_engagement(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "normalizedName": row["normalized_name"],
        "createdAt": row["created_at"],
    }


def _row_to_phase(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "projectId": row["project_id"],
        "name": row["name"],
        "sortOrder": row["sort_order"],
        "plannedStartDate": row["planned_start_date"],
        "plannedEndDate": row["planned_end_date"],
        "actualStartDate": row["actual_start_date"],
        "actualEndDate": row["actual_end_date"],
        "progressPercent": row["progress_percent"],
        "status": row["status"],
    }


def _row_to_milestone(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "projectId": row["project_id"],
        "name": row["name"],
        "targetDate": row["target_date"],
        "actualDate": row["actual_date"],
        "isCompleted": bool(row["is_completed"]),
    }


def _row_to_status_history(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "projectId": row["project_id"],
        "fromStatus": row["from_status"],
        "toStatus": row["to_status"],
        "changedAt": row["changed_at"],
    }


def _insert_status_history(
    conn: sqlite3.Connection,
    project_id: str,
    from_status: Optional[str],
    to_status: str,
    changed_at: Optional[str] = None,
) -> None:
    conn.execute(
        """
        INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (str(uuid.uuid4()), project_id, from_status, to_status, changed_at or _utc_now_iso()),
    )


def _hydrate_projects(conn: sqlite3.Connection, project_rows: List[sqlite3.Row]) -> List[Dict[str, Any]]:
    if not project_rows:
        return []

    project_ids = [r["id"] for r in project_rows]
    placeholders = ",".join("?" for _ in project_ids)

    eng_rows = conn.execute("SELECT * FROM client_engagements").fetchall()
    eng_map = {r["id"]: _row_to_engagement(r) for r in eng_rows}

    phase_rows = conn.execute(
        f"SELECT * FROM lifecycle_phases WHERE project_id IN ({placeholders}) ORDER BY sort_order ASC",
        project_ids,
    ).fetchall()
    phases_by_project: Dict[str, List[Dict[str, Any]]] = {pid: [] for pid in project_ids}
    for pr in phase_rows:
        phases_by_project[pr["project_id"]].append(_row_to_phase(pr))

    ms_rows = conn.execute(
        f"SELECT * FROM milestones WHERE project_id IN ({placeholders}) ORDER BY target_date ASC, name ASC",
        project_ids,
    ).fetchall()
    ms_by_project: Dict[str, List[Dict[str, Any]]] = {pid: [] for pid in project_ids}
    for mr in ms_rows:
        ms_by_project[mr["project_id"]].append(_row_to_milestone(mr))

    result: List[Dict[str, Any]] = []
    for r in project_rows:
        pid = r["id"]
        result.append(
            {
                "id": pid,
                "projectCode": r["project_code"],
                "projectName": r["project_name"],
                "technology": r["technology"],
                "sbu": r["sbu"],
                "clientEngagementId": r["client_engagement_id"],
                "clientEngagement": eng_map.get(r["client_engagement_id"]),
                "chargingType": r["charging_type"],
                "projectOwner": r["project_owner"],
                "status": r["status"],
                "ragHealth": r["rag_health"],
                "plannedStartDate": r["planned_start_date"],
                "plannedEndDate": r["planned_end_date"],
                "actualStartDate": r["actual_start_date"],
                "actualEndDate": r["actual_end_date"],
                "progressPercent": r["progress_percent"],
                "remarks": r["remarks"],
                "createdAt": r["created_at"],
                "updatedAt": r["updated_at"],
                "phases": phases_by_project.get(pid, []),
                "milestones": ms_by_project.get(pid, []),
            }
        )
    return result


def list_engagements(db_path: Path | None = None) -> List[Dict[str, Any]]:
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            "SELECT * FROM client_engagements ORDER BY LOWER(name) ASC"
        ).fetchall()
        return [_row_to_engagement(r) for r in rows]
    finally:
        conn.close()


def get_or_create_engagement_in_conn(
    conn: sqlite3.Connection, name: str
) -> Tuple[Dict[str, Any], bool]:
    display = clean_display_name(name)
    norm = normalize_engagement_name(display)
    existing = conn.execute(
        "SELECT * FROM client_engagements WHERE normalized_name = ?",
        (norm,),
    ).fetchone()
    if existing:
        return _row_to_engagement(existing), False

    eng_id = str(uuid.uuid4())
    now = _utc_now_iso()
    conn.execute(
        "INSERT INTO client_engagements (id, name, normalized_name, created_at) VALUES (?, ?, ?, ?)",
        (eng_id, display, norm, now),
    )
    row = conn.execute(
        "SELECT * FROM client_engagements WHERE id = ?", (eng_id,)
    ).fetchone()
    return _row_to_engagement(row), True


def create_or_get_engagement(name: str, db_path: Path | None = None) -> Tuple[Dict[str, Any], bool]:
    with db_transaction(db_path) as conn:
        return get_or_create_engagement_in_conn(conn, name)


def _resolve_engagement_id(conn: sqlite3.Connection, payload: ProjectUpsertIn) -> str:
    if payload.clientEngagementId:
        row = conn.execute(
            "SELECT id FROM client_engagements WHERE id = ?",
            (payload.clientEngagementId,),
        ).fetchone()
        if row:
            return row["id"]
        if not payload.clientEngagementName:
            raise AppError(400, "Selected Client Engagement does not exist", "INVALID_ENGAGEMENT")

    if payload.clientEngagementName:
        eng, _ = get_or_create_engagement_in_conn(conn, payload.clientEngagementName)
        return eng["id"]

    raise AppError(400, "Client Engagement is required", "INVALID_ENGAGEMENT")


def _expand_planned_span(
    planned_start: str,
    planned_end: str,
    phases: List[Dict[str, Any]],
) -> Tuple[str, str]:
    p_start = parse_iso_date(planned_start)
    p_end = parse_iso_date(planned_end)
    for ph in phases:
        ph_start = parse_iso_date(ph["plannedStartDate"])
        ph_end = parse_iso_date(ph["plannedEndDate"])
        if ph_start < p_start:
            p_start = ph_start
        if ph_end > p_end:
            p_end = ph_end
    return p_start.isoformat(), p_end.isoformat()


def list_projects(
    *,
    search: Optional[str] = None,
    fiscal_year: Optional[str] = None,
    sbus: Optional[List[str]] = None,
    technologies: Optional[List[str]] = None,
    charging_types: Optional[List[str]] = None,
    engagement_ids: Optional[List[str]] = None,
    statuses: Optional[List[str]] = None,
    rag_healths: Optional[List[str]] = None,
    project_id: Optional[str] = None,
    db_path: Path | None = None,
) -> Dict[str, Any]:
    conn = get_connection(db_path)
    try:
        total_count = conn.execute("SELECT COUNT(*) AS cnt FROM projects").fetchone()["cnt"]
        rows = conn.execute(
            "SELECT * FROM projects ORDER BY planned_start_date ASC, project_code ASC"
        ).fetchall()
        projects = _hydrate_projects(conn, rows)

        pid = project_id.strip() if project_id and project_id.strip() else None
        if pid:
            return {"projects": [p for p in projects if p["id"] == pid], "totalCount": total_count}

        filtered: List[Dict[str, Any]] = []
        search_q = search.strip().lower() if search and search.strip() else None

        for p in projects:
            if sbus and p["sbu"] not in sbus:
                continue
            if technologies and p["technology"] not in technologies:
                continue
            if charging_types and p["chargingType"] not in charging_types:
                continue
            if engagement_ids and p["clientEngagementId"] not in engagement_ids:
                continue
            if statuses and p["status"] not in statuses:
                continue
            if rag_healths and p["ragHealth"] not in rag_healths:
                continue
            if fiscal_year and fiscal_year.upper() != "ALL":
                if not project_overlaps_fiscal_year(
                    p["plannedStartDate"],
                    p["plannedEndDate"],
                    fiscal_year,
                    p["actualStartDate"],
                    p["actualEndDate"],
                ):
                    continue
            if search_q:
                eng_name = (p["clientEngagement"]["name"] if p["clientEngagement"] else "").lower()
                haystack = " ".join(
                    [
                        p["projectCode"].lower(),
                        p["projectName"].lower(),
                        eng_name,
                        p["projectOwner"].lower(),
                    ]
                )
                if search_q not in haystack:
                    continue
            filtered.append(p)

        return {"projects": filtered, "totalCount": total_count}
    finally:
        conn.close()


def get_project_by_id(project_id: str, db_path: Path | None = None) -> Dict[str, Any]:
    conn = get_connection(db_path)
    try:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            raise AppError(404, "Project not found", "NOT_FOUND")
        return _hydrate_projects(conn, [row])[0]
    finally:
        conn.close()


def create_project(payload: ProjectUpsertIn, db_path: Path | None = None) -> Dict[str, Any]:
    with db_transaction(db_path) as conn:
        dup = conn.execute(
            "SELECT id FROM projects WHERE LOWER(project_code) = LOWER(?)",
            (payload.projectCode,),
        ).fetchone()
        if dup:
            raise AppError(
                409,
                f"Project Code '{payload.projectCode}' already exists. Please enter a unique code.",
                "DUPLICATE_PROJECT_CODE",
            )

        engagement_id = _resolve_engagement_id(conn, payload)

        if payload.phases is None:
            phases_data = build_default_phases(
                payload.technology, payload.plannedStartDate, payload.plannedEndDate
            )
        else:
            phases_data = [
                {
                    "name": ph.name,
                    "sortOrder": idx,
                    "plannedStartDate": ph.plannedStartDate,
                    "plannedEndDate": ph.plannedEndDate,
                    "actualStartDate": ph.actualStartDate,
                    "actualEndDate": ph.actualEndDate,
                    "progressPercent": ph.progressPercent,
                    "status": ph.status,
                }
                for idx, ph in enumerate(payload.phases)
            ]

        p_start, p_end = _expand_planned_span(
            payload.plannedStartDate, payload.plannedEndDate, phases_data
        )
        calc_progress = calculate_project_progress(phases_data)

        project_id = str(uuid.uuid4())
        now = _utc_now_iso()

        conn.execute(
            """
            INSERT INTO projects (
                id, project_code, project_name, technology, sbu, client_engagement_id,
                charging_type, project_owner, status, rag_health,
                planned_start_date, planned_end_date, actual_start_date, actual_end_date,
                progress_percent, remarks, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                project_id,
                payload.projectCode,
                payload.projectName,
                payload.technology,
                payload.sbu,
                engagement_id,
                payload.chargingType,
                payload.projectOwner,
                payload.status,
                payload.ragHealth,
                p_start,
                p_end,
                payload.actualStartDate,
                payload.actualEndDate,
                calc_progress,
                payload.remarks,
                now,
                now,
            ),
        )

        _insert_status_history(conn, project_id, None, payload.status, now)

        for idx, ph in enumerate(phases_data):
            conn.execute(
                """
                INSERT INTO lifecycle_phases (
                    id, project_id, name, sort_order,
                    planned_start_date, planned_end_date,
                    actual_start_date, actual_end_date,
                    progress_percent, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    project_id,
                    ph["name"],
                    idx,
                    ph["plannedStartDate"],
                    ph["plannedEndDate"],
                    ph["actualStartDate"],
                    ph["actualEndDate"],
                    ph["progressPercent"],
                    ph["status"],
                ),
            )

        for ms in payload.milestones or []:
            conn.execute(
                """
                INSERT INTO milestones (
                    id, project_id, name, target_date, actual_date, is_completed
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    project_id,
                    ms.name,
                    ms.targetDate,
                    ms.actualDate,
                    1 if ms.isCompleted else 0,
                ),
            )

        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        return _hydrate_projects(conn, [row])[0]


def update_project(
    project_id: str, payload: ProjectUpsertIn, db_path: Path | None = None
) -> Dict[str, Any]:
    with db_transaction(db_path) as conn:
        existing = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not existing:
            raise AppError(404, "Project not found", "NOT_FOUND")
        if existing["status"] == "Cancelled":
            raise AppError(
                409,
                "Cancelled projects are locked. Reopen the project before saving changes.",
                "PROJECT_CANCELLED_LOCKED",
            )

        dup = conn.execute(
            "SELECT id FROM projects WHERE LOWER(project_code) = LOWER(?) AND id != ?",
            (payload.projectCode, project_id),
        ).fetchone()
        if dup:
            raise AppError(
                409,
                f"Project Code '{payload.projectCode}' already exists. Please enter a unique code.",
                "DUPLICATE_PROJECT_CODE",
            )

        engagement_id = _resolve_engagement_id(conn, payload)

        phases_data: Optional[List[Dict[str, Any]]] = None
        if payload.phases is not None:
            phases_data = [
                {
                    "name": ph.name,
                    "sortOrder": idx,
                    "plannedStartDate": ph.plannedStartDate,
                    "plannedEndDate": ph.plannedEndDate,
                    "actualStartDate": ph.actualStartDate,
                    "actualEndDate": ph.actualEndDate,
                    "progressPercent": ph.progressPercent,
                    "status": ph.status,
                }
                for idx, ph in enumerate(payload.phases)
            ]
            p_start, p_end = _expand_planned_span(
                payload.plannedStartDate, payload.plannedEndDate, phases_data
            )
            calc_progress = calculate_project_progress(phases_data)
        else:
            existing_phases = [
                _row_to_phase(r)
                for r in conn.execute(
                    "SELECT * FROM lifecycle_phases WHERE project_id = ?", (project_id,)
                ).fetchall()
            ]
            p_start, p_end = _expand_planned_span(
                payload.plannedStartDate, payload.plannedEndDate, existing_phases
            )
            calc_progress = calculate_project_progress(existing_phases)

        now = _utc_now_iso()
        conn.execute(
            """
            UPDATE projects SET
                project_code = ?, project_name = ?, technology = ?, sbu = ?,
                client_engagement_id = ?, charging_type = ?, project_owner = ?,
                status = ?, rag_health = ?, planned_start_date = ?, planned_end_date = ?,
                actual_start_date = ?, actual_end_date = ?, progress_percent = ?,
                remarks = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                payload.projectCode,
                payload.projectName,
                payload.technology,
                payload.sbu,
                engagement_id,
                payload.chargingType,
                payload.projectOwner,
                payload.status,
                payload.ragHealth,
                p_start,
                p_end,
                payload.actualStartDate,
                payload.actualEndDate,
                calc_progress,
                payload.remarks,
                now,
                project_id,
            ),
        )

        if existing["status"] != payload.status:
            _insert_status_history(conn, project_id, existing["status"], payload.status, now)

        if phases_data is not None:
            conn.execute("DELETE FROM lifecycle_phases WHERE project_id = ?", (project_id,))
            for idx, ph in enumerate(phases_data):
                conn.execute(
                    """
                    INSERT INTO lifecycle_phases (
                        id, project_id, name, sort_order,
                        planned_start_date, planned_end_date,
                        actual_start_date, actual_end_date,
                        progress_percent, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        project_id,
                        ph["name"],
                        idx,
                        ph["plannedStartDate"],
                        ph["plannedEndDate"],
                        ph["actualStartDate"],
                        ph["actualEndDate"],
                        ph["progressPercent"],
                        ph["status"],
                    ),
                )

        if payload.milestones is not None:
            conn.execute("DELETE FROM milestones WHERE project_id = ?", (project_id,))
            for ms in payload.milestones:
                conn.execute(
                    """
                    INSERT INTO milestones (
                        id, project_id, name, target_date, actual_date, is_completed
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        project_id,
                        ms.name,
                        ms.targetDate,
                        ms.actualDate,
                        1 if ms.isCompleted else 0,
                    ),
                )

        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        return _hydrate_projects(conn, [row])[0]


def delete_project(project_id: str, db_path: Path | None = None) -> None:
    with db_transaction(db_path) as conn:
        cur = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        if cur.rowcount == 0:
            raise AppError(404, "Project not found", "NOT_FOUND")


def get_project_status_history(project_id: str, db_path: Path | None = None) -> Dict[str, Any]:
    conn = get_connection(db_path)
    try:
        exists = conn.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not exists:
            raise AppError(404, "Project not found", "NOT_FOUND")
        rows = conn.execute(
            """
            SELECT id, project_id, from_status, to_status, changed_at
            FROM project_status_history
            WHERE project_id = ?
            ORDER BY changed_at DESC, rowid DESC
            """,
            (project_id,),
        ).fetchall()
        return {
            "projectId": project_id,
            "history": [_row_to_status_history(r) for r in rows],
        }
    finally:
        conn.close()


def reopen_project(project_id: str, db_path: Path | None = None) -> Dict[str, Any]:
    with db_transaction(db_path) as conn:
        existing = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not existing:
            raise AppError(404, "Project not found", "NOT_FOUND")
        if existing["status"] != "Cancelled":
            raise AppError(
                409,
                "Only Cancelled projects can be reopened.",
                "PROJECT_NOT_CANCELLED",
            )

        prev_row = conn.execute(
            """
            SELECT from_status
            FROM project_status_history
            WHERE project_id = ?
              AND to_status = 'Cancelled'
              AND from_status IS NOT NULL
              AND from_status != 'Cancelled'
            ORDER BY changed_at DESC, rowid DESC
            LIMIT 1
            """,
            (project_id,),
        ).fetchone()
        restored_status = prev_row["from_status"] if prev_row else "In Progress"

        now = _utc_now_iso()
        conn.execute(
            "UPDATE projects SET status = ?, updated_at = ? WHERE id = ?",
            (restored_status, now, project_id),
        )
        _insert_status_history(conn, project_id, "Cancelled", restored_status, now)

        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        hydrated = _hydrate_projects(conn, [row])[0]
        hist_rows = conn.execute(
            """
            SELECT id, project_id, from_status, to_status, changed_at
            FROM project_status_history
            WHERE project_id = ?
            ORDER BY changed_at DESC, rowid DESC
            """,
            (project_id,),
        ).fetchall()
        return {
            **hydrated,
            "restoredStatus": restored_status,
            "statusHistory": [_row_to_status_history(r) for r in hist_rows],
        }
