from __future__ import annotations

import io
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill

from .errors import AppError


def style_header_row(ws: Any, headers: List[str]) -> None:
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


def workbook_to_bytes(wb: openpyxl.Workbook) -> bytes:
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def cell_to_str(val: Any) -> str:
    if val is None:
        return ""
    return str(val).strip()


def cell_to_iso_date(val: Any) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.date().isoformat()
    if isinstance(val, date):
        return val.isoformat()
    s = str(val).strip()
    if not s:
        return None
    if len(s) != 10:
        raise ValueError("Date must be in YYYY-MM-DD format")
    date.fromisoformat(s)
    return s


def cell_to_progress(val: Any) -> int:
    if val is None or str(val).strip() == "":
        return 0
    if isinstance(val, bool):
        raise ValueError("Progress must be an integer between 0 and 100")
    num = float(val)
    if not num.is_integer() or num < 0 or num > 100:
        raise ValueError("Progress must be an integer between 0 and 100")
    return int(num)


def cell_to_bool(val: Any) -> bool:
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


def normalize_header(h: Any) -> str:
    return cell_to_str(h).rstrip("*").strip().lower()


def map_headers(ws: Any, expected_headers: List[str], sheet_name: str) -> Dict[str, int]:
    first_row = [cell.value for cell in ws[1]] if ws.max_row >= 1 else []
    header_map: Dict[str, int] = {}
    for idx, val in enumerate(first_row):
        norm = normalize_header(val)
        if norm:
            header_map[norm] = idx

    missing = [h for h in expected_headers if normalize_header(h) not in header_map]
    if missing:
        raise AppError(
            400,
            f"Invalid workbook format: Sheet '{sheet_name}' is missing required header(s): {', '.join(missing)}. Download the template and try again.",
            "INVALID_SCHEMA",
        )
    return header_map


def is_row_empty(row_vals: Tuple[Any, ...]) -> bool:
    return all(v is None or str(v).strip() == "" for v in row_vals)
