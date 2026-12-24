from __future__ import annotations

import math
from datetime import timedelta
from typing import Dict, List, Tuple

from app.core.fiscal_year import (
    format_fiscal_year,
    get_current_fiscal_year,
    get_fiscal_quarter,
    get_fiscal_year_bounds,
    get_fiscal_year_number,
    parse_fiscal_year,
    parse_iso_date,
)

TECHNOLOGIES: Tuple[str, ...] = ("AI", "Web", "RPA", "App", "Others")
SBUS: Tuple[str, ...] = (
    "CAMS",
    "CBPS",
    "EUSS",
    "GBS",
    "PGDC",
    "R&D",
    "Tech Stack",
    "WTPS",
)
CHARGING_TYPES: Tuple[str, ...] = ("Chargeback", "SHI", "SCR", "TBD")
PROJECT_STATUSES: Tuple[str, ...] = (
    "Not Started",
    "In Progress",
    "At Risk",
    "Delayed",
    "Completed",
    "On Hold",
    "Cancelled",
)
RAG_HEALTHS: Tuple[str, ...] = ("Green", "Amber", "Red")
ROLES: Tuple[str, ...] = ("admin", "viewer")

STANDARD_SDLC_PHASES: Tuple[str, ...] = (
    "Initiation",
    "Requirements & Design",
    "Build",
    "UAT",
    "Deployment",
    "Hypercare",
)

AI_LIFECYCLE_PHASES: Tuple[str, ...] = (
    "Problem Framing & Feasibility",
    "Data Collection & Prep",
    "Model Development & Training",
    "Evaluation & Validation",
    "Deployment & Integration",
    "Monitoring & Maintenance",
)


def is_ai_technology(technology: str) -> bool:
    return technology == "AI"


def calculate_project_progress(phases: List[Dict[str, object]]) -> int:
    """Compute project % Progress as the half-up rounded simple average of phase % values (0 if no phases)."""
    if not phases:
        return 0
    total = sum(int(p.get("progressPercent", 0) or 0) for p in phases)
    return int(math.floor((total / len(phases)) + 0.5))


def get_lifecycle_template(technology: str) -> Tuple[str, ...]:
    return AI_LIFECYCLE_PHASES if is_ai_technology(technology) else STANDARD_SDLC_PHASES


def build_default_phases(
    technology: str,
    planned_start: str,
    planned_end: str,
) -> List[Dict[str, object]]:
    """Split the project planned span evenly across the 6 default lifecycle phases."""
    names = get_lifecycle_template(technology)
    start_d = parse_iso_date(planned_start)
    end_d = parse_iso_date(planned_end)
    total_days = max((end_d - start_d).days + 1, 1)
    count = len(names)

    phases: List[Dict[str, object]] = []
    for idx, name in enumerate(names):
        p_start_offset = (idx * total_days) // count
        p_end_offset = ((idx + 1) * total_days) // count - 1
        if p_end_offset < p_start_offset:
            p_end_offset = p_start_offset
        if idx == count - 1:
            p_end_offset = total_days - 1

        p_start = start_d + timedelta(days=p_start_offset)
        p_end = min(start_d + timedelta(days=p_end_offset), end_d)
        if p_start > end_d:
            p_start = end_d
        if p_end < p_start:
            p_end = p_start

        phases.append(
            {
                "name": name,
                "sortOrder": idx,
                "plannedStartDate": p_start.isoformat(),
                "plannedEndDate": p_end.isoformat(),
                "actualStartDate": None,
                "actualEndDate": None,
                "progressPercent": 0,
                "status": "Not Started",
            }
        )
    return phases


def normalize_engagement_name(name: str) -> str:
    return " ".join(name.strip().split()).lower()


def clean_display_name(name: str) -> str:
    return " ".join(name.strip().split())


def project_overlaps_fiscal_year(
    planned_start: str,
    planned_end: str,
    fy_label: str,
    actual_start: str | None = None,
    actual_end: str | None = None,
) -> bool:
    """True if the project's planned (or actual) span overlaps the Oct 1 - Sep 30 FY window."""
    fy_year = parse_fiscal_year(fy_label)
    fy_start, fy_end = get_fiscal_year_bounds(fy_year)

    p_start = parse_iso_date(planned_start)
    p_end = parse_iso_date(planned_end)
    if p_start <= fy_end and p_end >= fy_start:
        return True

    if actual_start:
        a_start = parse_iso_date(actual_start)
        a_end = parse_iso_date(actual_end) if actual_end else max(a_start, p_end)
        if a_start <= fy_end and a_end >= fy_start:
            return True

    return False
