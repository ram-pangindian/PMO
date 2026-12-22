from __future__ import annotations

import io
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

from ..database import db_transaction, get_connection
from ..domain import (
    CHARGING_TYPES,
    PROJECT_STATUSES,
    RAG_HEALTHS,
    SBUS,
    TECHNOLOGIES,
    build_default_phases,
    calculate_project_progress,
    parse_iso_date,
)
from .project_service import AppError, _expand_planned_span, get_or_create_engagement_in_conn

SHEET_PROJECTS = "Projects"
SHEET_PHASES = "Phases"
SHEET_MILESTONES = "Milestones"
SHEET_REFERENCE = "Reference"

PROJECTS_HEADERS = [
    "Project Code*",
    "Project Name*",
    "Technology*",
    "SBU*",
    "Client Engagement*",
    "Charging Type*",
    "Project Owner / PM*",
    "Status*",
    "RAG Health*",
    "Planned Start Date*",
    "Planned End Date*",
    "Actual Start Date",
    "Actual End Date",
    "% Progress",
    "Remarks / Notes",
]

PHASES_HEADERS = [
    "Project Code*",
    "Phase Order*",
    "Phase Name*",
    "Planned Start Date*",
    "Planned End Date*",
    "Actual Start Date",
    "Actual End Date",
    "% Progress",
    "Status*",
]

MILESTONES_HEADERS = [
    "Project Code*",
    "Milestone Name*",
    "Target Date*",
    "Actual Date",
    "Completed",
]


def _style_header_row(ws: Any, headers: List[str]) -> None:
    header_fill = PatternFill(start_color="5236AB", end_color="5236AB", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    ws.append(headers)
    for col_idx, text in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")
        ws.column_dimensions[openpyxl.utils.get_column_letter(col_idx)].width = max(
            len(text) + 5, 16
        )
    ws.freeze_panes = "A2"


def create_base_workbook() -> openpyxl.Workbook:
    wb = openpyxl.Workbook()
    ws_projects = wb.active
    ws_projects.title = SHEET_PROJECTS
    _style_header_row(ws_projects, PROJECTS_HEADERS)

    ws_phases = wb.create_sheet(title=SHEET_PHASES)
    _style_header_row(ws_phases, PHASES_HEADERS)

    ws_milestones = wb.create_sheet(title=SHEET_MILESTONES)
    _style_header_row(ws_milestones, MILESTONES_HEADERS)

    ws_ref = wb.create_sheet(title=SHEET_REFERENCE)
    _style_header_row(
        ws_ref,
        ["Technology", "SBU", "Charging Type", "Status", "RAG Health", "Completed"],
    )

    ref_lists = [
        list(TECHNOLOGIES),
        list(SBUS),
        list(CHARGING_TYPES),
        list(PROJECT_STATUSES),
        list(RAG_HEALTHS),
        ["Yes", "No"],
    ]
    max_len = max(len(lst) for lst in ref_lists)
    for idx in range(max_len):
        ws_ref.append([lst[idx] if idx < len(lst) else None for lst in ref_lists])

    # Dropdown validations bound to Reference sheet
    validations_projects = [
        ("C2:C500", f"='{SHEET_REFERENCE}'!$A$2:$A${len(TECHNOLOGIES) + 1}"),
        ("D2:D500", f"='{SHEET_REFERENCE}'!$B$2:$B${len(SBUS) + 1}"),
        ("F2:F500", f"='{SHEET_REFERENCE}'!$C$2:$C${len(CHARGING_TYPES) + 1}"),
        ("H2:H500", f"='{SHEET_REFERENCE}'!$D$2:$D${len(PROJECT_STATUSES) + 1}"),
        ("I2:I500", f"='{SHEET_REFERENCE}'!$E$2:$E${len(RAG_HEALTHS) + 1}"),
    ]
    for cell_range, formula in validations_projects:
        dv = DataValidation(type="list", formula1=formula, allow_blank=True)
        ws_projects.add_data_validation(dv)
        dv.add(cell_range)

    dv_phase_status = DataValidation(
        type="list",
        formula1=f"='{SHEET_REFERENCE}'!$D$2:$D${len(PROJECT_STATUSES) + 1}",
        allow_blank=True,
    )
    ws_phases.add_data_validation(dv_phase_status)
    dv_phase_status.add("I2:I500")

    dv_completed = DataValidation(
        type="list",
        formula1=f"='{SHEET_REFERENCE}'!$F$2:$F$3",
        allow_blank=True,
    )
    ws_milestones.add_data_validation(dv_completed)
    dv_completed.add("E2:E500")

    return wb


def generate_template_bytes() -> bytes:
    wb = create_base_workbook()
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _cell_to_str(val: Any) -> str:
    if val is None:
        return ""
    return str(val).strip()


def _cell_to_iso_date(val: Any) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.date().isoformat()
    if isinstance(val, date):
        return val.isoformat()
    s = str(val).strip()
    if not s:
        return None
    parse_iso_date(s)
    return s


def _cell_to_progress(val: Any) -> int:
    if val is None or str(val).strip() == "":
        return 0
    if isinstance(val, bool):
        raise ValueError("Progress must be an integer between 0 and 100")
    num = float(val)
    if not num.is_integer() or num < 0 or num > 100:
        raise ValueError("Progress must be an integer between 0 and 100")
    return int(num)


def _cell_to_bool(val: Any) -> bool:
    if val is None or str(val).strip() == "":
        return False
    if isinstance(val, bool):
        return val
    s = str(val).strip().lower()
    if s in ("yes", "true", "1", "y"):
        return True
    if s in ("no", "false", "0", "n"):
        return False
    raise ValueError("Completed must be Yes or No")


def _normalize_header(h: Any) -> str:
    return _cell_to_str(h).rstrip("*").strip().lower()


def _map_headers(ws: Any, expected_headers: List[str], sheet_name: str) -> Dict[str, int]:
    first_row = [cell.value for cell in ws[1]] if ws.max_row >= 1 else []
    header_map: Dict[str, int] = {}
    for idx, val in enumerate(first_row):
        norm = _normalize_header(val)
        if norm:
            header_map[norm] = idx

    missing = [h for h in expected_headers if _normalize_header(h) not in header_map]
    if missing:
        raise AppError(
            400,
            f"Invalid workbook format: Sheet '{sheet_name}' is missing required header(s): {', '.join(missing)}. Download the template and try again.",
            "INVALID_SCHEMA",
        )
    return header_map


def _is_row_empty(row_vals: Tuple[Any, ...]) -> bool:
    return all(v is None or str(v).strip() == "" for v in row_vals)


def import_workbook(
    file_bytes: bytes,
    filename: str,
    update_existing: bool = False,
    db_path: Path | None = None,
) -> Dict[str, int]:
    if not filename or not filename.lower().endswith(".xlsx"):
        raise AppError(
            400,
            "Unsupported file format. Please upload a .xlsx file up to 10 MB.",
            "INVALID_FILE_TYPE",
        )
    if not file_bytes:
        raise AppError(400, "Uploaded file is empty.", "EMPTY_FILE")

    try:
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
    except Exception:
        raise AppError(
            400,
            "Invalid or corrupted .xlsx workbook. Please download the template and try again.",
            "CORRUPT_WORKBOOK",
        )

    if SHEET_PROJECTS not in wb.sheetnames:
        raise AppError(
            400,
            f"Invalid workbook format: Missing required '{SHEET_PROJECTS}' sheet. Download the template and try again.",
            "INVALID_SCHEMA",
        )

    ws_projects = wb[SHEET_PROJECTS]
    proj_h = _map_headers(ws_projects, PROJECTS_HEADERS, SHEET_PROJECTS)

    phases_h = (
        _map_headers(wb[SHEET_PHASES], PHASES_HEADERS, SHEET_PHASES)
        if SHEET_PHASES in wb.sheetnames
        else None
    )
    ms_h = (
        _map_headers(wb[SHEET_MILESTONES], MILESTONES_HEADERS, SHEET_MILESTONES)
        if SHEET_MILESTONES in wb.sheetnames
        else None
    )

    errors: List[Dict[str, Any]] = []
    parsed_projects: List[Dict[str, Any]] = []
    seen_codes: Dict[str, int] = {}

    conn_ro = get_connection(db_path)
    try:
        existing_db_codes = {
            r["project_code"].lower(): r["id"]
            for r in conn_ro.execute("SELECT id, project_code FROM projects").fetchall()
        }
    finally:
        conn_ro.close()

    def add_err(sheet: str, row_num: int, field: str, message: str) -> None:
        errors.append({"sheet": sheet, "row": row_num, "field": field, "message": message})

    def get_val(row_vals: Tuple[Any, ...], hmap: Dict[str, int], header: str) -> Any:
        idx = hmap[_normalize_header(header)]
        return row_vals[idx] if idx < len(row_vals) else None

    # 1. Validate Projects sheet
    for row_num, row_vals in enumerate(ws_projects.iter_rows(min_row=2, values_only=True), start=2):
        if _is_row_empty(row_vals):
            continue

        code = _cell_to_str(get_val(row_vals, proj_h, "Project Code*"))
        name = _cell_to_str(get_val(row_vals, proj_h, "Project Name*"))
        tech = _cell_to_str(get_val(row_vals, proj_h, "Technology*"))
        sbu = _cell_to_str(get_val(row_vals, proj_h, "SBU*"))
        engagement = _cell_to_str(get_val(row_vals, proj_h, "Client Engagement*"))
        charging = _cell_to_str(get_val(row_vals, proj_h, "Charging Type*"))
        owner = _cell_to_str(get_val(row_vals, proj_h, "Project Owner / PM*"))
        status = _cell_to_str(get_val(row_vals, proj_h, "Status*"))
        rag = _cell_to_str(get_val(row_vals, proj_h, "RAG Health*"))
        remarks = _cell_to_str(get_val(row_vals, proj_h, "Remarks / Notes")) or None

        if not code:
            add_err(SHEET_PROJECTS, row_num, "Project Code", "Project Code is required.")
        else:
            code_l = code.lower()
            if code_l in seen_codes:
                add_err(
                    SHEET_PROJECTS,
                    row_num,
                    "Project Code",
                    f"Duplicate Project Code '{code}' within uploaded workbook (first seen on row {seen_codes[code_l]}).",
                )
            else:
                seen_codes[code_l] = row_num
                if code_l in existing_db_codes and not update_existing:
                    add_err(
                        SHEET_PROJECTS,
                        row_num,
                        "Project Code",
                        f"Project Code '{code}' already exists. Enable 'Update existing projects' to overwrite.",
                    )

        if not name:
            add_err(SHEET_PROJECTS, row_num, "Project Name", "Project Name is required.")
        if tech not in TECHNOLOGIES:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Technology",
                f"Invalid Technology '{tech}'. Must be one of: {', '.join(TECHNOLOGIES)}.",
            )
        if sbu not in SBUS:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "SBU",
                f"Invalid SBU '{sbu}'. Must be one of: {', '.join(SBUS)}.",
            )
        if not engagement:
            add_err(
                SHEET_PROJECTS, row_num, "Client Engagement", "Client Engagement is required."
            )
        if charging not in CHARGING_TYPES:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Charging Type",
                f"Invalid Charging Type '{charging}'. Must be one of: {', '.join(CHARGING_TYPES)}.",
            )
        if not owner:
            add_err(
                SHEET_PROJECTS, row_num, "Project Owner / PM", "Project Owner / PM is required."
            )
        if status not in PROJECT_STATUSES:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Status",
                f"Invalid Status '{status}'. Must be one of: {', '.join(PROJECT_STATUSES)}.",
            )
        if rag not in RAG_HEALTHS:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "RAG Health",
                f"Invalid RAG Health '{rag}'. Must be one of: {', '.join(RAG_HEALTHS)}.",
            )

        p_start: Optional[str] = None
        p_end: Optional[str] = None
        a_start: Optional[str] = None
        a_end: Optional[str] = None
        progress = 0

        try:
            p_start = _cell_to_iso_date(get_val(row_vals, proj_h, "Planned Start Date*"))
            if not p_start:
                add_err(
                    SHEET_PROJECTS,
                    row_num,
                    "Planned Start Date",
                    "Planned Start Date is required (YYYY-MM-DD).",
                )
        except ValueError:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Planned Start Date",
                "Invalid date format. Use YYYY-MM-DD.",
            )

        try:
            p_end = _cell_to_iso_date(get_val(row_vals, proj_h, "Planned End Date*"))
            if not p_end:
                add_err(
                    SHEET_PROJECTS,
                    row_num,
                    "Planned End Date",
                    "Planned End Date is required (YYYY-MM-DD).",
                )
        except ValueError:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Planned End Date",
                "Invalid date format. Use YYYY-MM-DD.",
            )

        if p_start and p_end and parse_iso_date(p_end) < parse_iso_date(p_start):
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Planned End Date",
                "Planned End Date cannot be earlier than Planned Start Date.",
            )

        try:
            a_start = _cell_to_iso_date(get_val(row_vals, proj_h, "Actual Start Date"))
        except ValueError:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Actual Start Date",
                "Invalid date format. Use YYYY-MM-DD.",
            )

        try:
            a_end = _cell_to_iso_date(get_val(row_vals, proj_h, "Actual End Date"))
        except ValueError:
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Actual End Date",
                "Invalid date format. Use YYYY-MM-DD.",
            )

        if a_start and a_end and parse_iso_date(a_end) < parse_iso_date(a_start):
            add_err(
                SHEET_PROJECTS,
                row_num,
                "Actual End Date",
                "Actual End Date cannot be earlier than Actual Start Date.",
            )

        try:
            progress = _cell_to_progress(get_val(row_vals, proj_h, "% Progress"))
        except ValueError as exc:
            add_err(SHEET_PROJECTS, row_num, "% Progress", str(exc))

        parsed_projects.append(
            {
                "projectCode": code,
                "projectName": name,
                "technology": tech,
                "sbu": sbu,
                "clientEngagementName": engagement,
                "chargingType": charging,
                "projectOwner": owner,
                "status": status,
                "ragHealth": rag,
                "plannedStartDate": p_start,
                "plannedEndDate": p_end,
                "actualStartDate": a_start,
                "actualEndDate": a_end,
                "progressPercent": progress,
                "remarks": remarks,
            }
        )

    if not parsed_projects and not errors:
        raise AppError(
            400,
            "Uploaded workbook contains no project rows in the 'Projects' sheet.",
            "EMPTY_WORKBOOK",
        )

    # 2. Validate Phases sheet (optional rows)
    phases_by_code: Dict[str, List[Dict[str, Any]]] = {}
    if phases_h is not None:
        ws_phases = wb[SHEET_PHASES]
        for row_num, row_vals in enumerate(
            ws_phases.iter_rows(min_row=2, values_only=True), start=2
        ):
            if _is_row_empty(row_vals):
                continue
            code = _cell_to_str(get_val(row_vals, phases_h, "Project Code*"))
            phase_name = _cell_to_str(get_val(row_vals, phases_h, "Phase Name*"))
            status = _cell_to_str(get_val(row_vals, phases_h, "Status*")) or "Not Started"
            order_raw = get_val(row_vals, phases_h, "Phase Order*")

            if not code or code.lower() not in seen_codes:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Project Code",
                    f"Project Code '{code}' does not match any project in the Projects sheet.",
                )
            if not phase_name:
                add_err(SHEET_PHASES, row_num, "Phase Name", "Phase Name is required.")
            if status not in PROJECT_STATUSES:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Status",
                    f"Invalid Status '{status}'. Must be one of: {', '.join(PROJECT_STATUSES)}.",
                )

            order_num = 0
            try:
                if order_raw is None or str(order_raw).strip() == "":
                    raise ValueError()
                order_f = float(order_raw)
                if not order_f.is_integer() or order_f < 0:
                    raise ValueError()
                order_num = int(order_f)
            except ValueError:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Phase Order",
                    "Phase Order must be a non-negative integer.",
                )

            ph_p_start: Optional[str] = None
            ph_p_end: Optional[str] = None
            ph_a_start: Optional[str] = None
            ph_a_end: Optional[str] = None
            ph_progress = 0

            try:
                ph_p_start = _cell_to_iso_date(get_val(row_vals, phases_h, "Planned Start Date*"))
                if not ph_p_start:
                    add_err(
                        SHEET_PHASES,
                        row_num,
                        "Planned Start Date",
                        "Planned Start Date is required (YYYY-MM-DD).",
                    )
            except ValueError:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Planned Start Date",
                    "Invalid date format. Use YYYY-MM-DD.",
                )

            try:
                ph_p_end = _cell_to_iso_date(get_val(row_vals, phases_h, "Planned End Date*"))
                if not ph_p_end:
                    add_err(
                        SHEET_PHASES,
                        row_num,
                        "Planned End Date",
                        "Planned End Date is required (YYYY-MM-DD).",
                    )
            except ValueError:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Planned End Date",
                    "Invalid date format. Use YYYY-MM-DD.",
                )

            if ph_p_start and ph_p_end and parse_iso_date(ph_p_end) < parse_iso_date(ph_p_start):
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Planned End Date",
                    "Planned End Date cannot be earlier than Planned Start Date.",
                )

            try:
                ph_a_start = _cell_to_iso_date(get_val(row_vals, phases_h, "Actual Start Date"))
            except ValueError:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Actual Start Date",
                    "Invalid date format. Use YYYY-MM-DD.",
                )

            try:
                ph_a_end = _cell_to_iso_date(get_val(row_vals, phases_h, "Actual End Date"))
            except ValueError:
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Actual End Date",
                    "Invalid date format. Use YYYY-MM-DD.",
                )

            if ph_a_start and ph_a_end and parse_iso_date(ph_a_end) < parse_iso_date(ph_a_start):
                add_err(
                    SHEET_PHASES,
                    row_num,
                    "Actual End Date",
                    "Actual End Date cannot be earlier than Actual Start Date.",
                )

            try:
                ph_progress = _cell_to_progress(get_val(row_vals, phases_h, "% Progress"))
            except ValueError as exc:
                add_err(SHEET_PHASES, row_num, "% Progress", str(exc))

            if code:
                phases_by_code.setdefault(code.lower(), []).append(
                    {
                        "name": phase_name,
                        "sortOrder": order_num,
                        "plannedStartDate": ph_p_start,
                        "plannedEndDate": ph_p_end,
                        "actualStartDate": ph_a_start,
                        "actualEndDate": ph_a_end,
                        "progressPercent": ph_progress,
                        "status": status,
                    }
                )

    # 3. Validate Milestones sheet (optional rows)
    milestones_by_code: Dict[str, List[Dict[str, Any]]] = {}
    if ms_h is not None:
        ws_ms = wb[SHEET_MILESTONES]
        for row_num, row_vals in enumerate(ws_ms.iter_rows(min_row=2, values_only=True), start=2):
            if _is_row_empty(row_vals):
                continue
            code = _cell_to_str(get_val(row_vals, ms_h, "Project Code*"))
            ms_name = _cell_to_str(get_val(row_vals, ms_h, "Milestone Name*"))

            if not code or code.lower() not in seen_codes:
                add_err(
                    SHEET_MILESTONES,
                    row_num,
                    "Project Code",
                    f"Project Code '{code}' does not match any project in the Projects sheet.",
                )
            if not ms_name:
                add_err(SHEET_MILESTONES, row_num, "Milestone Name", "Milestone Name is required.")

            t_date: Optional[str] = None
            a_date: Optional[str] = None
            completed = False

            try:
                t_date = _cell_to_iso_date(get_val(row_vals, ms_h, "Target Date*"))
                if not t_date:
                    add_err(
                        SHEET_MILESTONES,
                        row_num,
                        "Target Date",
                        "Target Date is required (YYYY-MM-DD).",
                    )
            except ValueError:
                add_err(
                    SHEET_MILESTONES, row_num, "Target Date", "Invalid date format. Use YYYY-MM-DD."
                )

            try:
                a_date = _cell_to_iso_date(get_val(row_vals, ms_h, "Actual Date"))
            except ValueError:
                add_err(
                    SHEET_MILESTONES, row_num, "Actual Date", "Invalid date format. Use YYYY-MM-DD."
                )

            try:
                completed = _cell_to_bool(get_val(row_vals, ms_h, "Completed"))
            except ValueError as exc:
                add_err(SHEET_MILESTONES, row_num, "Completed", str(exc))

            if code:
                milestones_by_code.setdefault(code.lower(), []).append(
                    {
                        "name": ms_name,
                        "targetDate": t_date,
                        "actualDate": a_date,
                        "isCompleted": completed,
                    }
                )

    # All-or-nothing gate
    if errors:
        raise AppError(
            422,
            f"Import blocked: {len(errors)} validation error(s) found. Existing data was not modified.",
            "VALIDATION_ERROR",
            details=errors,
        )

    # 4. Atomic Commit inside single SQLite transaction
    created = 0
    updated = 0
    engagements_created = 0
    now = datetime.now(timezone.utc).isoformat()

    with db_transaction(db_path) as conn:
        for proj in parsed_projects:
            code_l = proj["projectCode"].lower()
            eng, eng_was_created = get_or_create_engagement_in_conn(
                conn, proj["clientEngagementName"]
            )
            if eng_was_created:
                engagements_created += 1

            raw_phases = phases_by_code.get(code_l)
            if raw_phases:
                phases = sorted(raw_phases, key=lambda x: x["sortOrder"])
            else:
                phases = build_default_phases(
                    proj["technology"], proj["plannedStartDate"], proj["plannedEndDate"]
                )

            p_start, p_end = _expand_planned_span(
                proj["plannedStartDate"], proj["plannedEndDate"], phases
            )
            calc_progress = calculate_project_progress(phases)
            milestones = milestones_by_code.get(code_l, [])

            existing_row = conn.execute(
                "SELECT id FROM projects WHERE LOWER(project_code) = ?", (code_l,)
            ).fetchone()

            if existing_row:
                project_id = existing_row["id"]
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
                        proj["projectCode"],
                        proj["projectName"],
                        proj["technology"],
                        proj["sbu"],
                        eng["id"],
                        proj["chargingType"],
                        proj["projectOwner"],
                        proj["status"],
                        proj["ragHealth"],
                        p_start,
                        p_end,
                        proj["actualStartDate"],
                        proj["actualEndDate"],
                        calc_progress,
                        proj["remarks"],
                        now,
                        project_id,
                    ),
                )
                conn.execute("DELETE FROM lifecycle_phases WHERE project_id = ?", (project_id,))
                conn.execute("DELETE FROM milestones WHERE project_id = ?", (project_id,))
                updated += 1
            else:
                project_id = str(uuid.uuid4())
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
                        proj["projectCode"],
                        proj["projectName"],
                        proj["technology"],
                        proj["sbu"],
                        eng["id"],
                        proj["chargingType"],
                        proj["projectOwner"],
                        proj["status"],
                        proj["ragHealth"],
                        p_start,
                        p_end,
                        proj["actualStartDate"],
                        proj["actualEndDate"],
                        calc_progress,
                        proj["remarks"],
                        now,
                        now,
                    ),
                )
                created += 1

            for idx, ph in enumerate(phases):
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

            for ms in milestones:
                conn.execute(
                    """
                    INSERT INTO milestones (
                        id, project_id, name, target_date, actual_date, is_completed
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        project_id,
                        ms["name"],
                        ms["targetDate"],
                        ms["actualDate"],
                        1 if ms["isCompleted"] else 0,
                    ),
                )

    return {
        "created": created,
        "updated": updated,
        "engagementsCreated": engagements_created,
    }


def export_workbook_bytes(projects: List[Dict[str, Any]]) -> bytes:
    if not projects:
        raise AppError(
            400,
            "No projects available to export for the selected view. Adjust your filters or add projects first.",
            "EMPTY_EXPORT",
        )

    wb = create_base_workbook()
    ws_projects = wb[SHEET_PROJECTS]
    ws_phases = wb[SHEET_PHASES]
    ws_milestones = wb[SHEET_MILESTONES]

    for p in projects:
        eng_name = p["clientEngagement"]["name"] if p.get("clientEngagement") else ""
        ws_projects.append(
            [
                p["projectCode"],
                p["projectName"],
                p["technology"],
                p["sbu"],
                eng_name,
                p["chargingType"],
                p["projectOwner"],
                p["status"],
                p["ragHealth"],
                p["plannedStartDate"],
                p["plannedEndDate"],
                p.get("actualStartDate") or "",
                p.get("actualEndDate") or "",
                p["progressPercent"],
                p.get("remarks") or "",
            ]
        )

        for idx, ph in enumerate(p.get("phases", [])):
            ws_phases.append(
                [
                    p["projectCode"],
                    ph.get("sortOrder", idx),
                    ph["name"],
                    ph["plannedStartDate"],
                    ph["plannedEndDate"],
                    ph.get("actualStartDate") or "",
                    ph.get("actualEndDate") or "",
                    ph["progressPercent"],
                    ph["status"],
                ]
            )

        for ms in p.get("milestones", []):
            ws_milestones.append(
                [
                    p["projectCode"],
                    ms["name"],
                    ms["targetDate"],
                    ms.get("actualDate") or "",
                    "Yes" if ms.get("isCompleted") else "No",
                ]
            )

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
