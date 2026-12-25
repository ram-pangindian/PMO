# Implementation Plan: CR-009 - Period Capacity Consistency Fix & Dynamic Logged-Day Capacity Display

## Metadata
- **Source CR:** `docs/change-requests/CR-009.md` (`Status: Approved`)
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Summary & Scope Boundaries
- **Objective:** Anchor Resources period capacity (`activeDateRange`, `weekdays`, `capacityHoursPerPerson`, and per-person `capacityHours`) strictly to time-based filters (`fiscalYear`, `startDate`, `endDate`) so non-date filters never shrink capacity, compute per-person `loggedDays` and `loggedCapacityHours` across the active time period, and display `{loggedCapacityHours}h / {capacityHours}h` with a descriptive tooltip and `loggedCapacityHours` sorting in the **Utilization by Person** Capacity column while keeping the `Project Utilization %` formula unchanged.
- **Out of Scope:** Changing `Project Utilization %` denominator, changing 8h/weekday baseline, or modifying Resources table row styles / Client manual CSS/HTML edits.

## Architecture & Data Contracts
- **Backend (`app/modules/resources/service.py`):**
  - Separate `time_clauses`/`time_params` (`fiscalYear`, `startDate`, `endDate` only) from full `clauses`/`params` (adding `projectKey`, `issueType`, `search`, `epicLink`, `epicExceptionsOnly`).
  - Query `SELECT MIN(work_date) AS min_d, MAX(work_date) AS max_d FROM resource_worklogs {time_where_sql}` for period capacity bounds (`cap_min = start_date or period_min`, `cap_max = end_date or period_max` when not both explicit).
  - Query `SELECT username, COUNT(DISTINCT work_date) AS logged_days FROM resource_worklogs {time_where_sql} GROUP BY username` for per-person `loggedDays` and `loggedCapacityHours = round(loggedDays * 8.0, 2)`.
  - Emit additive `loggedDays` and `loggedCapacityHours` on each `byPerson` record (`ADR-009`).
- **Frontend (`static/js/modules/resources/view.js`, `resources.css`, `index.html`):**
  - Sort Capacity header on `loggedCapacityHours` (`data-sort="loggedCapacityHours"`, `aria-sort`).
  - Render `<span class="res-cap-cell ...">` with optional `.res-cap-dot` (`is-partial`), `.res-cap-logged`, `.res-cap-sep`, `.res-cap-period`, `tabindex="0"`, `title`, and `aria-label` per `CR-009-design.md`.
  - Bump `?v=9` → `?v=10` in `static/index.html`.

## Task Breakdown
- **T-01:** UI/UX Design Spec (`docs/modules/resources/CR-009-design.md`) — Completed.
- **T-02:** Backend time-filter-only period capacity & `loggedDays` aggregation (`app/modules/resources/service.py`).
- **T-03:** Frontend dual-value Capacity cell, tooltip, sort, scoped CSS & `?v=10` (`view.js`, `resources.css`, `index.html`).
- **T-04:** Automated API & edge-case tests (`tests/resources/test_resources_api.py`).
- **T-05:** Docs & ADR updates (`docs/modules/resources/requirements.md`, `docs/architecture/decisions.md`).
- **T-06:** Post-Build UI/UX & Planner Reviews + QA Verification.
