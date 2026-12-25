# QA Verification Report: CR-009 - Period Capacity Consistency Fix & Dynamic Logged-Day Capacity Display

## Metadata
- **Source CR:** `docs/change-requests/CR-009.md`
- **Source Plan:** `docs/modules/resources/CR-009-plan.md`
- **Date:** `2026-12-24`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
CR-009 passed all independent QA verification checks on Cycle 1 with `0` Critical, `0` High, `0` Medium, and `0` Low defects. All 4 Acceptance Criteria (`AC-1`–`AC-4`), edge cases, XSS/accessibility safeguards, RBAC boundaries, and Client manual CSS/HTML preservation rules were verified against code, automated tests (`31/31` passing), and live Uvicorn HTTP smoke probes. The build is cleared for Client Sprint Review.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `31 passed, 1 warning in 2.10s` (exit code `0`): `test_domain.py` (6), `test_excel_api.py` (4), `test_projects_api.py` (8), `test_resources_api.py` (7 — incl. 2 new CR-009 tests), `test_migrations.py` (3), `test_static_assets.py` (3). |
| Live Server HTTP Smoke Probe | Uvicorn (`127.0.0.1:8095`, `?v=10`) | `Pass` | `GET /` (`200`, `text/html; charset=utf-8`, `no-cache`), `GET /api/resources/dashboard` as `viewer` (`200`, `application/json`), `GET /static/styles/modules/resources.css?v=10` (`200`, `text/css; charset=utf-8`, `no-cache`), `GET /static/js/app.js?v=10` (`200`, `application/javascript`, `no-cache`), `GET /static/js/modules/resources/view.js` (`200`, `application/javascript`, `no-cache`). |
| Static Asset & Post-Dev Reviews | `tests/test_static_assets.py`, Planner Code Review, `CR-009-ui-review.md` | `Pass` | Balanced CSS braces/comments, valid JS/CSS MIME + `no-cache` headers, Planner Review `PASS` (`0` findings), UI/UX Review `PASS` (Cycle 1, `0` findings). |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Period capacity remains anchored at `40h` (5 weekdays) under non-date filters (`search`, `epicLink`, `projectKey`, `issueType`) when no explicit Work Date Range is set, in both KPI summary and **Utilization by Person**. | `Pass` | Verified in `app/modules/resources/service.py` (`time_clauses`/`time_params` separated from non-date filters for `MIN/MAX(work_date)` period bounds) and `test_period_capacity_consistency_and_logged_day_capacity_under_non_date_filters`: filtering by `search="Katada"`, `epicLink="Epic-Alpha"`, `issueType="Task"`, `projectKey="PHAUTODEV"&epicLink="Epic-Alpha"`, and zero-match `search="nonexistent-user"` all kept `activeDateRange.weekdays == 5`, `capacityHoursPerPerson == 40.0`, `kpis.totalCapacityHours == 40.0` (for 1 active resource), and `katada.capacityHours == 40.0`. |
| `AC-2` | **Capacity** column in **Utilization by Person** displays `{N × 8}h / {W × 8}h` using distinct `work_date` entries scoped strictly to the active time period, with a descriptive singular/plural weekday-entry tooltip and `loggedCapacityHours` sort. | `Pass` | Verified in `app/modules/resources/service.py` (`SELECT username, COUNT(DISTINCT work_date) ... {time_where_sql} GROUP BY username`, `loggedCapacityHours = round(logged_days * 8.0, 2)`), `tests/resources/test_resources_api.py` (`fullweek@cgi.com` retained `loggedDays == 5` / `40.0h` even when filtered to `epicLink="Epic-Alpha"` excluding Friday's BTL entry), and `static/js/modules/resources/view.js`: renders `{loggedCapacityHours}h / {capacityHours}h`, sorts via `data-sort="loggedCapacityHours"` + `th[aria-sort]`, and sets escaped `title` (`"{N} of {W} weekday(s) with entries"`) and spoken `aria-label`. |
| `AC-3` | `Project Utilization %` remains `(Project Hours ÷ Period Capacity Hours) × 100` (`32h ÷ 40h = 80.0%`, `Healthy`), same-day entries count as 1 logged day, and a 0-weekday explicit range evaluates utilization safely to `0.0%`. | `Pass` | Verified in `app/modules/resources/service.py` (`round((p_hrs / cap_per_person) * 100.0, 1) if cap_per_person > 0 else 0.0`) and both new pytest tests: Katada's two `4h` entries on `2026-11-30` + three `8h` entries on Dec 1–3 yielded `loggedDays == 4`, `loggedCapacityHours == 32.0`, `projectUtilizationPercent == 80.0`, `utilizationBand == "healthy"`; weekend-only range (`2026-12-05`–`2026-12-06`) yielded `weekdays == 0`, `capacityHours == 0.0`, `loggedCapacityHours == 8.0`, and `projectUtilizationPercent == 0.0` (both KPI and row) with zero division errors. |
| `AC-4` | Explicit `startDate`/`endDate` and `fiscalYear` filters dynamically update period capacity and `loggedDays`/`loggedCapacityHours`; all `CR-001`–`CR-008` regression tests pass; Client manual CSS/HTML edits remain preserved. | `Pass` | Verified in `test_capacity_edge_cases_weekend_zero_weekday_range_and_time_filters` (mid-week `2026-12-01`–`2026-12-03` -> `24.0h` / `3` logged days; empty `FY26` -> `0` weekdays / `0.0h`), `test_combined_fiscal_year_and_date_range_filters`, full `31/31` pytest pass, and file inspection: `resources.css` preserves `.res-table tbody td`, `.res-table thead th.num`/`.res-table tbody td.num`, and `.res-person-name`; `index.html` preserves `CGI`, `PMO Platform`, and bumps all assets to `?v=10`; `shell.css` preserves `.brand-pmo`; `requirements.md` and `decisions.md` (`ADR-009`) updated. |

## Edge Case & UI/UX Checks
- **Edge Cases / Permissions:** `Pass` — Verified weekend logging (`6` logged days in `5`-weekday period -> `48h / 40h`, `120.0%` `over`, `.is-above`), zero-weekday explicit range (`8h / 0h`, `0.0%` utilization), empty Fiscal Year (`0h` capacity, empty state), zero-match non-date filter (empty table with intact `40h` period range), same-day entry deduplication, invalid date `400 INVALID_DATE`, XSS escaping (`escapeHtml` on `title`, `aria-label`, and all dynamic strings), and `X-PMO-Role` RBAC (`viewer` `200` on dashboard, `403` on import/delete).
- **UI/UX Compliance *(UI/UX Impact: Yes)*:** `Pass` — Matches `docs/modules/resources/CR-009-design.md` and passed `CR-009-ui-review.md` (Cycle 1). All four states (`.is-zero`, `.is-partial` + `6px` amber `.res-cap-dot`, `.is-above`, full-week neutral), `tabindex="0"` keyboard focus ring (`:focus-visible`), `aria-hidden="true"` on decorative dot/slash, tabular numerals, and responsive horizontal scroll inside `.res-table-wrap` verified.

## Defect Log
None.

## Non-Blocking Notes / Backlog Suggestions
- None.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
- **Action Required:** Present **CR-009** to the Client for Sprint Review sign-off.
