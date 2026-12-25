from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.core.database import db_transaction, get_connection
from app.core.errors import AppError
from app.core.fiscal_year import (
    format_fiscal_year,
    get_fiscal_year_bounds,
    get_fiscal_year_number,
    parse_fiscal_year,
    parse_iso_date as _parse_iso_date,
)
from app.modules.resources.csv_service import parse_tempo_csv

HOURS_PER_WEEKDAY = 8.0


def parse_iso_date(iso_str: str) -> date:
    try:
        return _parse_iso_date(iso_str.strip())
    except ValueError as exc:
        raise AppError(400, f"Invalid date '{iso_str}'. Expected YYYY-MM-DD.", "INVALID_DATE") from exc


def fiscal_year_for_date(iso_str: str) -> str:
    return format_fiscal_year(get_fiscal_year_number(parse_iso_date(iso_str)))


def fiscal_year_bounds(fy_label: str) -> Tuple[str, str]:
    try:
        fy_year = parse_fiscal_year(fy_label)
    except ValueError as exc:
        raise AppError(400, f"Invalid fiscalYear '{fy_label}'. Expected e.g. FY27.", "INVALID_FILTER") from exc
    start_d, end_d = get_fiscal_year_bounds(fy_year)
    return start_d.isoformat(), end_d.isoformat()


def count_weekdays(start_iso: str, end_iso: str) -> int:
    start_d = parse_iso_date(start_iso)
    end_d = parse_iso_date(end_iso)
    if end_d < start_d:
        return 0
    total_days = (end_d - start_d).days + 1
    full_weeks, remainder = divmod(total_days, 7)
    weekdays = full_weeks * 5
    for offset in range(remainder):
        if (start_d + timedelta(days=offset)).weekday() < 5:
            weekdays += 1
    return weekdays


def utilization_band(util_pct: float) -> str:
    if util_pct < 70.0:
        return "under"
    if util_pct <= 100.0:
        return "healthy"
    return "over"


def is_leaver_name(full_name: Optional[str]) -> bool:
    return bool(full_name and full_name.strip().lower().endswith("[x]"))


def import_csv_worklogs(
    db_path: Optional[Path], file_name: str, raw_bytes: bytes
) -> Dict[str, Any]:
    clean_name = (file_name or "").strip()
    if not clean_name.lower().endswith(".csv"):
        raise AppError(400, "Only .csv files are supported for Jira Tempo worklog import.", "INVALID_FILE_TYPE")

    rows = parse_tempo_csv(raw_bytes)
    min_date = min(r["workDate"] for r in rows)
    max_date = max(r["workDate"] for r in rows)
    total_hours = round(sum(r["hours"] for r in rows), 2)
    unique_resources = len({r["username"] for r in rows})
    epic_rows = [r for r in rows if r["isEpicException"]]
    epic_hours = round(sum(r["hours"] for r in epic_rows), 2)

    batch_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    with db_transaction(db_path) as conn:
        replaced_rows = conn.execute(
            "SELECT COUNT(*) AS cnt FROM resource_worklogs WHERE work_date >= ? AND work_date <= ?",
            (min_date, max_date),
        ).fetchone()["cnt"]

        if replaced_rows:
            conn.execute(
                "DELETE FROM resource_worklogs WHERE work_date >= ? AND work_date <= ?",
                (min_date, max_date),
            )

        conn.execute(
            """
            INSERT INTO resource_import_batches (
                id, file_name, uploaded_at, min_date, max_date,
                row_count, total_hours, replaced_rows
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (batch_id, clean_name, now, min_date, max_date, len(rows), total_hours, replaced_rows),
        )

        conn.executemany(
            """
            INSERT INTO resource_worklogs (
                id, batch_id, issue_key, issue_summary, hours,
                work_date, work_datetime, username, full_name, period,
                issue_type, issue_status, project_key, project_name,
                epic_link, work_description, reporter, billable, label_1,
                is_btl, is_epic_exception
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    str(uuid.uuid4()),
                    batch_id,
                    r["issueKey"],
                    r["issueSummary"],
                    r["hours"],
                    r["workDate"],
                    r["workDatetime"],
                    r["username"],
                    r["fullName"],
                    r["period"],
                    r["issueType"],
                    r["issueStatus"],
                    r["projectKey"],
                    r["projectName"],
                    r["epicLink"],
                    r["workDescription"],
                    r["reporter"],
                    r["billable"],
                    r["label1"],
                    r["isBtl"],
                    r["isEpicException"],
                )
                for r in rows
            ],
        )

    return {
        "batchId": batch_id,
        "fileName": clean_name,
        "uploadedAt": now,
        "minDate": min_date,
        "maxDate": max_date,
        "importedRows": len(rows),
        "replacedRows": replaced_rows,
        "totalHours": total_hours,
        "uniqueResources": unique_resources,
        "epicExceptionCount": len(epic_rows),
        "epicExceptionHours": epic_hours,
    }


def get_resources_dashboard(
    db_path: Optional[Path] = None,
    *,
    fiscal_year: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    project_key: Optional[str] = None,
    issue_type: Optional[str] = None,
    search: Optional[str] = None,
    epic_link: Optional[str] = None,
    epic_exceptions_only: bool = False,
    include_leavers: bool = False,
) -> Dict[str, Any]:
    if start_date:
        parse_iso_date(start_date)
    if end_date:
        parse_iso_date(end_date)
    if start_date and end_date and end_date < start_date:
        raise AppError(400, "endDate cannot be earlier than startDate.", "INVALID_DATE_RANGE")

    conn = get_connection(db_path)
    try:
        # Global filter metadata from all stored worklogs
        meta_row = conn.execute(
            "SELECT COUNT(*) AS total_rows, MIN(work_date) AS min_d, MAX(work_date) AS max_d FROM resource_worklogs"
        ).fetchone()
        total_stored_rows = meta_row["total_rows"]
        stored_min = meta_row["min_d"]
        stored_max = meta_row["max_d"]

        project_keys = [
            r["project_key"]
            for r in conn.execute(
                "SELECT DISTINCT project_key FROM resource_worklogs ORDER BY project_key"
            ).fetchall()
        ]
        issue_types = [
            r["issue_type"]
            for r in conn.execute(
                "SELECT DISTINCT issue_type FROM resource_worklogs ORDER BY issue_type"
            ).fetchall()
        ]
        distinct_dates = [
            r["work_date"]
            for r in conn.execute("SELECT DISTINCT work_date FROM resource_worklogs").fetchall()
        ]
        fiscal_years = sorted({fiscal_year_for_date(d) for d in distinct_dates})

        batch_count = conn.execute("SELECT COUNT(*) AS cnt FROM resource_import_batches").fetchone()["cnt"]

        time_clauses: List[str] = []
        time_params: List[Any] = []

        if fiscal_year and fiscal_year.strip().lower() != "all":
            fy_start, fy_end = fiscal_year_bounds(fiscal_year)
            time_clauses.append("work_date >= ? AND work_date <= ?")
            time_params.extend([fy_start, fy_end])

        if start_date:
            time_clauses.append("work_date >= ?")
            time_params.append(start_date)
        if end_date:
            time_clauses.append("work_date <= ?")
            time_params.append(end_date)

        time_where_sql = f"WHERE {' AND '.join(time_clauses)}" if time_clauses else ""

        time_rows = conn.execute(
            f"SELECT work_date, username, full_name FROM resource_worklogs {time_where_sql}",
            time_params,
        ).fetchall()
        active_time_rows = (
            time_rows
            if include_leavers
            else [r for r in time_rows if not is_leaver_name(r["full_name"])]
        )
        period_min = min((r["work_date"] for r in active_time_rows), default=None)
        period_max = max((r["work_date"] for r in active_time_rows), default=None)

        logged_dates_by_user: Dict[str, set] = {}
        for tr in active_time_rows:
            logged_dates_by_user.setdefault(tr["username"], set()).add(tr["work_date"])
        logged_days_by_user: Dict[str, int] = {
            uname: len(dates) for uname, dates in logged_dates_by_user.items()
        }

        clauses: List[str] = list(time_clauses)
        params: List[Any] = list(time_params)

        if project_key and project_key.strip().lower() != "all":
            clauses.append("project_key = ?")
            params.append(project_key.strip())

        if issue_type and issue_type.strip().lower() != "all":
            clauses.append("issue_type = ?")
            params.append(issue_type.strip())

        if search and search.strip():
            q = f"%{search.strip().lower()}%"
            clauses.append(
                "(LOWER(full_name) LIKE ? OR LOWER(username) LIKE ? OR LOWER(issue_key) LIKE ? OR LOWER(epic_link) LIKE ?)"
            )
            params.extend([q, q, q, q])

        if epic_link is not None and epic_link.strip() != "":
            clean_epic = epic_link.strip()
            if clean_epic == "(No Epic)":
                clauses.append("TRIM(COALESCE(epic_link, '')) = ''")
            else:
                clauses.append("TRIM(epic_link) = ?")
                params.append(clean_epic)

        if epic_exceptions_only:
            clauses.append("is_epic_exception = 1")

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        rows = conn.execute(
            f"SELECT * FROM resource_worklogs {where_sql} ORDER BY work_date DESC, full_name ASC",
            params,
        ).fetchall()
        if not include_leavers:
            rows = [r for r in rows if not is_leaver_name(r["full_name"])]
    finally:
        conn.close()

    # Determine active capacity date range strictly from time filters (CR-009)
    if start_date and end_date:
        cap_min, cap_max = start_date, end_date
    else:
        cap_min = start_date or period_min
        cap_max = end_date or period_max

    weekdays = count_weekdays(cap_min, cap_max) if (cap_min and cap_max) else 0
    cap_per_person = round(weekdays * HOURS_PER_WEEKDAY, 2)

    person_map: Dict[str, Dict[str, Any]] = {}
    epic_map: Dict[Tuple[str, str], Dict[str, Any]] = {}
    proj_map: Dict[str, Dict[str, Any]] = {}
    exceptions: List[Dict[str, Any]] = []

    total_hours = 0.0
    project_hours = 0.0
    btl_hours = 0.0
    btl_row_count = 0
    project_row_count = 0
    epic_exception_hours = 0.0
    epic_exception_users = set()

    for r in rows:
        hrs = float(r["hours"])
        is_btl = bool(r["is_btl"])
        is_epic = bool(r["is_epic_exception"])
        uname = r["username"]
        fname = r["full_name"]
        pkey = r["project_key"]
        pname = r["project_name"] or pkey
        epic_name = r["epic_link"].strip() or "(No Epic)"

        total_hours += hrs
        if is_btl:
            btl_hours += hrs
            btl_row_count += 1
        else:
            project_hours += hrs
            project_row_count += 1

        if is_epic:
            epic_exception_hours += hrs
            epic_exception_users.add(uname)
            exceptions.append(
                {
                    "id": r["id"],
                    "workDate": r["work_date"],
                    "fullName": fname,
                    "username": uname,
                    "issueKey": r["issue_key"],
                    "issueSummary": r["issue_summary"],
                    "projectKey": pkey,
                    "hours": round(hrs, 2),
                    "workDescription": r["work_description"],
                }
            )

        # Aggregate by person
        p_rec = person_map.setdefault(
            uname,
            {
                "username": uname,
                "fullName": fname,
                "projectHours": 0.0,
                "btlHours": 0.0,
                "totalHours": 0.0,
                "epicExceptionCount": 0,
                "epicExceptionHours": 0.0,
            },
        )
        if is_btl:
            p_rec["btlHours"] += hrs
        else:
            p_rec["projectHours"] += hrs
        p_rec["totalHours"] += hrs
        if is_epic:
            p_rec["epicExceptionCount"] += 1
            p_rec["epicExceptionHours"] += hrs

        # Aggregate by epic
        e_rec = epic_map.setdefault(
            (epic_name, pkey),
            {
                "epicLink": epic_name,
                "projectKey": pkey,
                "entryCount": 0,
                "projectHours": 0.0,
                "btlHours": 0.0,
                "totalHours": 0.0,
                "users": set(),
            },
        )
        e_rec["entryCount"] += 1
        if is_btl:
            e_rec["btlHours"] += hrs
        else:
            e_rec["projectHours"] += hrs
        e_rec["totalHours"] += hrs
        e_rec["users"].add(uname)

        # Aggregate by Jira project
        pr_rec = proj_map.setdefault(
            pkey,
            {
                "projectKey": pkey,
                "projectName": pname,
                "entryCount": 0,
                "projectHours": 0.0,
                "btlHours": 0.0,
                "totalHours": 0.0,
                "users": set(),
            },
        )
        pr_rec["entryCount"] += 1
        if is_btl:
            pr_rec["btlHours"] += hrs
        else:
            pr_rec["projectHours"] += hrs
        pr_rec["totalHours"] += hrs
        pr_rec["users"].add(uname)

    by_person: List[Dict[str, Any]] = []
    for rec in person_map.values():
        p_hrs = round(rec["projectHours"], 2)
        b_hrs = round(rec["btlHours"], 2)
        t_hrs = round(rec["totalHours"], 2)
        logged_days = logged_days_by_user.get(rec["username"], 0)
        logged_cap_hrs = round(logged_days * HOURS_PER_WEEKDAY, 2)
        util_pct = round((p_hrs / cap_per_person) * 100.0, 1) if cap_per_person > 0 else 0.0
        by_person.append(
            {
                "username": rec["username"],
                "fullName": rec["fullName"],
                "projectHours": p_hrs,
                "btlHours": b_hrs,
                "totalHours": t_hrs,
                "loggedDays": logged_days,
                "loggedCapacityHours": logged_cap_hrs,
                "capacityHours": cap_per_person,
                "projectUtilizationPercent": util_pct,
                "utilizationBand": utilization_band(util_pct),
                "epicExceptionCount": rec["epicExceptionCount"],
                "epicExceptionHours": round(rec["epicExceptionHours"], 2),
            }
        )
    by_person.sort(key=lambda x: (-x["projectUtilizationPercent"], x["fullName"].lower()))

    by_epic: List[Dict[str, Any]] = []
    for rec in epic_map.values():
        t_hrs = round(rec["totalHours"], 2)
        by_epic.append(
            {
                "epicLink": rec["epicLink"],
                "projectKey": rec["projectKey"],
                "entryCount": rec["entryCount"],
                "resourceCount": len(rec["users"]),
                "projectHours": round(rec["projectHours"], 2),
                "btlHours": round(rec["btlHours"], 2),
                "totalHours": t_hrs,
                "sharePercent": round((t_hrs / total_hours) * 100.0, 1) if total_hours > 0 else 0.0,
            }
        )
    by_epic.sort(key=lambda x: (-x["totalHours"], x["epicLink"].lower()))

    by_project: List[Dict[str, Any]] = []
    for rec in proj_map.values():
        t_hrs = round(rec["totalHours"], 2)
        by_project.append(
            {
                "projectKey": rec["projectKey"],
                "projectName": rec["projectName"],
                "entryCount": rec["entryCount"],
                "resourceCount": len(rec["users"]),
                "projectHours": round(rec["projectHours"], 2),
                "btlHours": round(rec["btlHours"], 2),
                "totalHours": t_hrs,
                "sharePercent": round((t_hrs / total_hours) * 100.0, 1) if total_hours > 0 else 0.0,
            }
        )
    by_project.sort(key=lambda x: (-x["totalHours"], x["projectKey"]))

    active_resources = len(by_person)
    total_capacity = round(active_resources * cap_per_person, 2)
    team_util_pct = round((project_hours / total_capacity) * 100.0, 1) if total_capacity > 0 else 0.0

    return {
        "totalStoredRows": total_stored_rows,
        "filteredRows": len(rows),
        "batchCount": batch_count,
        "activeDateRange": {
            "minDate": cap_min,
            "maxDate": cap_max,
            "weekdays": weekdays,
            "capacityHoursPerPerson": cap_per_person,
        },
        "kpis": {
            "totalHours": round(total_hours, 2),
            "projectHours": round(project_hours, 2),
            "btlHours": round(btl_hours, 2),
            "btlRowCount": btl_row_count,
            "projectRowCount": project_row_count,
            "activeResources": active_resources,
            "totalCapacityHours": total_capacity,
            "projectUtilizationPercent": team_util_pct,
            "utilizationBand": utilization_band(team_util_pct),
            "complianceIssueCount": len(exceptions),
            "complianceIssuePeople": len(epic_exception_users),
            "complianceIssueHours": round(epic_exception_hours, 2),
            "epicExceptionCount": len(exceptions),
            "epicExceptionPeople": len(epic_exception_users),
            "epicExceptionHours": round(epic_exception_hours, 2),
        },
        "byPerson": by_person,
        "byEpic": by_epic,
        "byProject": by_project,
        "exceptions": exceptions,
        "filterOptions": {
            "projectKeys": project_keys,
            "issueTypes": issue_types,
            "fiscalYears": fiscal_years,
            "storedDateRange": {"minDate": stored_min, "maxDate": stored_max},
        },
    }


def list_import_batches(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            """
            SELECT b.*,
                   (SELECT COUNT(*) FROM resource_worklogs w WHERE w.batch_id = b.id) AS active_rows
            FROM resource_import_batches b
            ORDER BY b.uploaded_at DESC
            """
        ).fetchall()
    finally:
        conn.close()

    return [
        {
            "id": r["id"],
            "fileName": r["file_name"],
            "uploadedAt": r["uploaded_at"],
            "minDate": r["min_date"],
            "maxDate": r["max_date"],
            "rowCount": r["row_count"],
            "activeRows": r["active_rows"],
            "totalHours": round(float(r["total_hours"]), 2),
            "replacedRows": r["replaced_rows"],
        }
        for r in rows
    ]


def delete_import_batch(db_path: Optional[Path], batch_id: str) -> None:
    with db_transaction(db_path) as conn:
        existing = conn.execute(
            "SELECT id FROM resource_import_batches WHERE id = ?", (batch_id,)
        ).fetchone()
        if not existing:
            raise AppError(404, "Import batch not found.", "NOT_FOUND")
        conn.execute("DELETE FROM resource_import_batches WHERE id = ?", (batch_id,))


def clear_all_worklogs(db_path: Optional[Path] = None) -> Dict[str, int]:
    with db_transaction(db_path) as conn:
        deleted_rows = conn.execute("SELECT COUNT(*) AS cnt FROM resource_worklogs").fetchone()["cnt"]
        conn.execute("DELETE FROM resource_worklogs")
        conn.execute("DELETE FROM resource_import_batches")
    return {"deletedRows": deleted_rows}
