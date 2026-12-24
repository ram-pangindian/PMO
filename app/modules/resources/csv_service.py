from __future__ import annotations

import csv
import io
from datetime import datetime
from typing import Any, Dict, List

from app.core.errors import AppError

REQUIRED_HEADERS = (
    "issue key",
    "hours",
    "work date",
    "username",
    "full name",
    "issue type",
    "project key",
)

OPTIONAL_HEADERS = (
    "issue summary",
    "period",
    "issue status",
    "project name",
    "epic link",
    "work description",
    "reporter",
    "billable",
    "label 1",
)

DATE_FORMATS = (
    "%Y-%m-%d %H:%M",
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d",
    "%m/%d/%Y %H:%M",
    "%m/%d/%Y",
    "%d/%m/%Y %H:%M",
    "%d/%m/%Y",
)


def _normalize_header(val: str) -> str:
    return " ".join(str(val or "").strip().lower().split())


def _parse_work_date(raw: str) -> str:
    text = str(raw or "").strip()
    if not text:
        raise ValueError("Work date is required.")
    # Fast path for ISO prefix YYYY-MM-DD...
    if len(text) >= 10 and text[4] == "-" and text[7] == "-":
        try:
            dt = datetime.strptime(text[:10], "%Y-%m-%d")
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            pass
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    raise ValueError(f"Unrecognized Work date format '{text}'. Expected YYYY-MM-DD.")


def parse_tempo_csv(raw_bytes: bytes) -> List[Dict[str, Any]]:
    if not raw_bytes or not raw_bytes.strip():
        raise AppError(400, "Uploaded CSV file is empty.", "EMPTY_FILE")

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            text = raw_bytes.decode("latin-1")
        except Exception as exc:
            raise AppError(400, "Unable to decode CSV file as UTF-8 or Latin-1.", "INVALID_CSV") from exc

    reader = csv.reader(io.StringIO(text, newline=""))
    try:
        raw_headers = next(reader)
    except StopIteration:
        raise AppError(400, "Uploaded CSV file has no header row.", "EMPTY_FILE")

    # Map normalized header -> FIRST occurrence index so duplicate columns (e.g. 'Account')
    # and empty trailing columns never collide or raise errors.
    header_map: Dict[str, int] = {}
    for idx, col in enumerate(raw_headers):
        norm = _normalize_header(col)
        if norm and norm not in header_map:
            header_map[norm] = idx

    missing = [h for h in REQUIRED_HEADERS if h not in header_map]
    if missing:
        raise AppError(
            400,
            f"Missing required Jira Tempo CSV column(s): {', '.join(missing)}.",
            "MISSING_COLUMNS",
        )

    def cell(row: List[str], key: str) -> str:
        idx = header_map.get(key)
        if idx is None or idx >= len(row):
            return ""
        return str(row[idx] or "").strip()

    parsed_rows: List[Dict[str, Any]] = []
    errors: List[Dict[str, Any]] = []

    for row_num, row in enumerate(reader, start=2):
        if not row or all(not str(c or "").strip() for c in row):
            continue

        issue_key = cell(row, "issue key")
        hours_raw = cell(row, "hours")
        work_dt_raw = cell(row, "work date")
        username = cell(row, "username").lower()
        full_name = cell(row, "full name")
        issue_type = cell(row, "issue type")
        project_key = cell(row, "project key")

        row_errors = False
        if not issue_key:
            errors.append({"row": row_num, "field": "Issue Key", "message": "Issue Key is required."})
            row_errors = True
        if not username:
            errors.append({"row": row_num, "field": "Username", "message": "Username is required."})
            row_errors = True
        if not full_name:
            full_name = username
        if not issue_type:
            errors.append({"row": row_num, "field": "Issue Type", "message": "Issue Type is required."})
            row_errors = True
        if not project_key:
            errors.append({"row": row_num, "field": "Project Key", "message": "Project Key is required."})
            row_errors = True

        hours_val = 0.0
        try:
            hours_val = float(hours_raw)
            if hours_val < 0:
                raise ValueError("Hours cannot be negative.")
        except (ValueError, TypeError):
            errors.append({"row": row_num, "field": "Hours", "message": f"Invalid Hours value '{hours_raw}'."})
            row_errors = True

        work_date = ""
        try:
            work_date = _parse_work_date(work_dt_raw)
        except ValueError as exc:
            errors.append({"row": row_num, "field": "Work date", "message": str(exc)})
            row_errors = True

        if row_errors:
            continue

        itype_lower = issue_type.lower()
        parsed_rows.append(
            {
                "issueKey": issue_key,
                "issueSummary": cell(row, "issue summary"),
                "hours": round(hours_val, 4),
                "workDate": work_date,
                "workDatetime": work_dt_raw,
                "username": username,
                "fullName": full_name,
                "period": cell(row, "period"),
                "issueType": issue_type,
                "issueStatus": cell(row, "issue status"),
                "projectKey": project_key,
                "projectName": cell(row, "project name"),
                "epicLink": cell(row, "epic link"),
                "workDescription": cell(row, "work description"),
                "reporter": cell(row, "reporter"),
                "billable": cell(row, "billable"),
                "label1": cell(row, "label 1"),
                "isBtl": 1 if itype_lower == "below the line" else 0,
                "isEpicException": 1 if itype_lower == "epic" else 0,
            }
        )

    if errors:
        raise AppError(
            422,
            f"CSV import blocked: {len(errors)} validation error(s) found. Existing data was not modified.",
            "VALIDATION_ERROR",
            details=errors[:50],
        )

    if not parsed_rows:
        raise AppError(400, "Uploaded CSV contains no worklog rows.", "EMPTY_FILE")

    return parsed_rows
