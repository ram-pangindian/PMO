# Implementation Plan: CR-008 - Resources UX Refinements, Epic Drill-Down Chips, Date Range Fix & Global Bottom-Right Toasters

## Metadata
- **Source CR:** `docs/change-requests/CR-008.md` (`Status: Approved`)
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`
- **Files Inspected:**
  - `docs/change-requests/CR-008.md`
  - `docs/architecture/decisions.md`, `docs/architecture/dependencies.md`
  - `docs/modules/resources/requirements.md`
  - `app/modules/resources/router.py`, `app/modules/resources/service.py`
  - `static/js/modules/resources/api.js`, `static/js/modules/resources/view.js`
  - `static/js/shared/dateRange.js`, `static/js/shared/alerts.js`
  - `static/styles/tokens.css`, `static/styles/shell.css`, `static/styles/modules/resources.css`
  - `static/index.html`
  - `tests/resources/test_resources_api.py`
  - `Roles/UIUX/README.md`, `Roles/UIUX/components/chips.md`, `Roles/UIUX/components/data-tables.md`, `Roles/UIUX/components/alerts.md`

## Summary & Scope Boundaries
- **Objective:** Fix the Resources Work Date Range callback bug (`Invalid date '[object Object]'`), replace the `Epic Exceptions Only` toggle with a non-clickable **Compliance Issues** KPI card backed by generic `complianceIssue*` fields, implement clickable `Epic Link` drill-down (including `(No Epic)`) with a dismissible Filter Chip, align Resources table **headers only** with `data-tables.md` while preserving manual CSS edits, relocate timed toaster alerts to bottom-right globally, and expand automated API test coverage.
- **Out of Scope:**
  - Modifying Resources table **row** styling (row height, padding, hover background, or `.res-person-name` color/weight).
  - Displaying Filter Chips for non-Epic filters (`Fiscal Year`, `Date Range`, `Jira Project`, `Issue Type`, `Search`) or replacing the `Reset` button with `Clear all filters`.
  - Making the **Compliance Issues** KPI card clickable.
  - Adding new compliance rules beyond Epic clocking exceptions in this CR.
  - Making Resource Names or Jira Project Keys clickable drill-downs.

## Interface & Data Contracts
- `GET /api/resources/dashboard` adds optional `epicLink: Optional[str] = Query(default=None)`:
  - When `"(No Epic)"`, filters `TRIM(COALESCE(epic_link, '')) = ''`.
  - Otherwise filters `TRIM(epic_link) = ?`.
- `kpis` adds `complianceIssueCount`, `complianceIssueHours`, `complianceIssuePeople` alongside existing `epicException*` fields (`ADR-008`).
- `bindDateRangeControls` `onApply(drId, { startDate, endDate } = {})` destructures the 2nd argument object cleanly.

## Task Breakdown
- **T-01:** UI/UX Design Spec (`docs/modules/resources/CR-008-design.md`) — Completed.
- **T-02:** Backend API & Service Updates (`app/modules/resources/router.py`, `app/modules/resources/service.py`).
- **T-03:** Frontend Bug Fix, Compliance KPI & Epic Drill-Down Interactions (`static/js/modules/resources/api.js`, `static/js/modules/resources/view.js`).
- **T-04:** Resources DataTable Headers CSS, Filter Chip Styling, Global Bottom-Right Toasters & Cache Busting (`static/styles/modules/resources.css`, `static/styles/shell.css`, `static/js/shared/alerts.js`, `static/index.html` `?v=9`).
- **T-05:** Automated API Tests (`tests/resources/test_resources_api.py`).
- **T-06:** Docs & ADR Updates (`Roles/UIUX/README.md`, `Roles/UIUX/components/alerts.md`, `docs/modules/resources/requirements.md`, `docs/architecture/decisions.md`).
- **T-07:** Post-Build UI/UX & Planner Reviews + QA Verification.
