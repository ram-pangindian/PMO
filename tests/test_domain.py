from datetime import date

import pytest

from app.domain import (
    AI_LIFECYCLE_PHASES,
    STANDARD_SDLC_PHASES,
    build_default_phases,
    get_current_fiscal_year,
    get_fiscal_quarter,
    get_fiscal_year_bounds,
    get_fiscal_year_number,
    normalize_engagement_name,
    project_overlaps_fiscal_year,
)


def test_fiscal_year_oct_1_to_sep_30_boundaries():
    assert get_fiscal_year_number(date(2026, 9, 30)) == 2026
    assert get_fiscal_year_number(date(2026, 10, 1)) == 2027
    assert get_current_fiscal_year(date(2026, 12, 22)) == "FY27"
    assert get_fiscal_year_bounds(2027) == (date(2026, 10, 1), date(2027, 9, 30))


def test_fiscal_quarters_mapping():
    assert get_fiscal_quarter(date(2026, 10, 1)) == "Q1"
    assert get_fiscal_quarter(date(2026, 12, 31)) == "Q1"
    assert get_fiscal_quarter(date(2027, 1, 1)) == "Q2"
    assert get_fiscal_quarter(date(2027, 3, 31)) == "Q2"
    assert get_fiscal_quarter(date(2027, 4, 1)) == "Q3"
    assert get_fiscal_quarter(date(2027, 6, 30)) == "Q3"
    assert get_fiscal_quarter(date(2027, 7, 1)) == "Q4"
    assert get_fiscal_quarter(date(2027, 9, 30)) == "Q4"


def test_cross_fy_project_overlap():
    # Spans Sep 15, 2026 to Nov 15, 2026 -> overlaps both FY26 and FY27, not FY28
    assert project_overlaps_fiscal_year("2026-09-15", "2026-11-15", "FY26") is True
    assert project_overlaps_fiscal_year("2026-09-15", "2026-11-15", "FY27") is True
    assert project_overlaps_fiscal_year("2026-09-15", "2026-11-15", "FY28") is False


def test_lifecycle_templates():
    sdlc = build_default_phases("Web", "2026-10-01", "2027-03-31")
    assert [p["name"] for p in sdlc] == list(STANDARD_SDLC_PHASES)
    assert sdlc[0]["plannedStartDate"] == "2026-10-01"
    assert sdlc[-1]["plannedEndDate"] == "2027-03-31"

    ai = build_default_phases("AI", "2026-10-01", "2027-03-31")
    assert [p["name"] for p in ai] == list(AI_LIFECYCLE_PHASES)


def test_engagement_normalization():
    assert normalize_engagement_name("  Acme   Corp ") == "acme corp"
    assert normalize_engagement_name("ACME CORP") == "acme corp"
