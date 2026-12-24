from __future__ import annotations

from datetime import date
from typing import Tuple


def parse_iso_date(value: str) -> date:
    if not isinstance(value, str) or len(value) != 10:
        raise ValueError("Date must be in YYYY-MM-DD format")
    return date.fromisoformat(value)


def get_fiscal_year_number(d: date) -> int:
    """Fiscal year runs Oct 1 to Sep 30, named by ending calendar year.
    Example: 2026-10-01 -> 2027 (FY27); 2026-09-30 -> 2026 (FY26).
    """
    return d.year + 1 if d.month >= 10 else d.year


def format_fiscal_year(fy_year: int) -> str:
    return f"FY{str(fy_year)[-2:]}"


def parse_fiscal_year(fy_label: str) -> int:
    """Parse 'FY27' or 'FY2027' into full ending calendar year integer (2027)."""
    cleaned = fy_label.strip().upper()
    if not cleaned.startswith("FY"):
        raise ValueError(f"Invalid fiscal year label: {fy_label}")
    digits = cleaned[2:]
    if not digits.isdigit():
        raise ValueError(f"Invalid fiscal year label: {fy_label}")
    if len(digits) == 2:
        return 2000 + int(digits)
    if len(digits) == 4:
        return int(digits)
    raise ValueError(f"Invalid fiscal year label: {fy_label}")


def get_fiscal_year_bounds(fy_year: int) -> Tuple[date, date]:
    """Return (Oct 1 of fy_year-1, Sep 30 of fy_year)."""
    return date(fy_year - 1, 10, 1), date(fy_year, 9, 30)


def get_fiscal_quarter(d: date) -> str:
    """Q1: Oct-Dec, Q2: Jan-Mar, Q3: Apr-Jun, Q4: Jul-Sep."""
    if d.month in (10, 11, 12):
        return "Q1"
    if d.month in (1, 2, 3):
        return "Q2"
    if d.month in (4, 5, 6):
        return "Q3"
    return "Q4"


def get_current_fiscal_year(today: date | None = None) -> str:
    return format_fiscal_year(get_fiscal_year_number(today or date.today()))
