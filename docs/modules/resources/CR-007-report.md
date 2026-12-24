# QA Verification Report: CR-007 - Resources Module (v1 — Actuals Only, Standalone)

## Metadata
- **Source CR:** `docs/change-requests/CR-007.md` (`Status: Approved`)
- **Source Plan:** `docs/modules/resources/CR-007-plan.md`
- **Source UI/UX Review:** `docs/modules/resources/CR-007-ui-review.md` (Cycle 2 Verdict: `PASS`)
- **Date:** `2026-12-23`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
**CR-007** passes independent QA verification with **5/5 Acceptance Criteria (`AC-1`–`AC-5`) verified**, **27/27 automated tests passing** (zero regressions across `CR-001`–`CR-006`), **live Uvicorn HTTP smoke checks green (`?v=8`)**, and **0 Critical, 0 High, and 0 Medium defects**. All backend CSV parsing, capacity/utilization math, Epic compliance callouts, atomic date-window re-upload replacement, RBAC enforcement, SQLite migration isolation, XSS escaping, and UI/UX Cycle 2 fixes are confirmed in place. The build is cleared for **Client Sprint Review / Demo**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration / Regression Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `27 passed, 1 warning in 2.16s` (exit code `0`): `tests/projects/test_domain.py` (6), `tests/projects/test_excel_api.py` (4), `tests/projects/test_projects_api.py` (8), `tests/resources/test_resources_api.py` (3), `tests/test_migrations.py` (3), `tests/test_static_assets.py` (3). |
| Live HTTP Smoke Probe (`?v=8`) | Uvicorn on `127.0.0.1:8098` (`GET /`, `/api/resources/dashboard`, `/api/resources/imports`, CSS & JS assets) | `Pass` | All endpoints & assets returned `200 OK` with expected MIME types (`text/html`, `application/json`, `text/css`, `application/javascript`) and `Cache-Control: no-cache`. |
| Migration & Module Isolation Check | `tests/test_migrations.py` + static code audit | `Pass` | `002_resources.sql` applied once via `schema_migrations`; zero `app.modules.*` imports in `app/core/`; zero `modules/*` imports in `static/js/shared/`; zero cross-module imports or FKs to `projects`. |
| Static Assets & Syntax Check | `tests/test_static_assets.py` | `Pass` | Balanced CSS braces/comments, valid MIME headers, `no-cache`, and `404` on removed legacy assets/routes. |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Upload 69-column sample Tempo CSV (`docs/input/Report_2026-11-30_2026-12-04.csv`) with duplicate `Account` headers and 275 rows as `admin` via `POST /api/resources/import`. | `Pass` | `test_import_sample_tempo_csv_accuracy_btl_and_epic_exceptions` passed: HTTP `200`, `importedRows=275`, `totalHours=1335.0`, `uniqueResources=35`, `minDate="2026-11-30"`, `maxDate="2026-12-04"`, `0` parse errors. `csv_service.py` uses index-mapped `csv.reader` (first occurrence wins) with `utf-8-sig` BOM handling. |
| `AC-2` | Verify BTL separation, 40h/wk capacity (`8h × 5 weekdays`), Team Project Utilization %, and `<70%` / `70–100%` / `>100%` threshold bands. | `Pass` | Verified via `GET /api/resources/dashboard` in `test_resources_api.py`: `weekdays=5`, `capacityHoursPerPerson=40.0`, `totalCapacityHours=1400.0`, `btlRowCount=89`, `btlHours=621.25`, `projectRowCount=186`, `projectHours=713.75`, `totalHours=1335.0` (`713.75 + 621.25`), `projectUtilizationPercent=51.0` (`under`). All 35 `byPerson` entries match `utilization_band()` rules (`<70%` under, `70–100%` healthy, `>100%` over) and render threshold-colored progress bars in `view.js` / `resources.css`. |
| `AC-3` | Verify `Epic` clocking rows do not block import, are flagged as compliance exceptions, trigger banner + KPI, and appear in Compliance Exceptions tab/filter. | `Pass` | Verified via `test_resources_api.py` and `view.js`: import succeeds with `epicExceptionCount=4`, `epicExceptionPeople=1`, `epicExceptionHours=10.0`; all 4 rows are `PHAUTODEV-14760` logged by `Vizconde, Jhimwell G`. `GET /api/resources/dashboard?epicExceptionsOnly=true` returns `filteredRows=4` / `10.0` hrs. `view.js` renders `.res-compliance-banner` (`role="alert"`), `.res-kpi-danger` card, and the `Compliance Exceptions` tab with all required columns. |
| `AC-4` | Verify re-uploading same/overlapping CSV replaces rows atomically without double-counting, and Import History supports batch delete + Clear All. | `Pass` | Verified via `test_reupload_replaces_overlapping_date_window_and_import_history_management`: second upload returns `importedRows=275`, `replacedRows=275`, keeping `totalStoredRows=275` and `totalHours=1335.0`. `GET /api/resources/imports` lists both batches with `activeRows=275` on latest; `DELETE /api/resources/imports/{id}` returns `204` and cascades to `0` worklogs; `DELETE /api/resources/worklogs` returns `200` with `deletedRows=275` and empties batch history. |
| `AC-5` | Verify RBAC (`viewer` `403` on writes, `200` on reads), `#/gantt` ↔ `#/resources` navigation lifecycle, `002_resources.sql` migration, zero regressions, and static assets. | `Pass` | `test_resources_rbac_and_validation_errors` confirmed `403` for `viewer` on `POST /api/resources/import`, `DELETE /api/resources/imports/{id}`, and `DELETE /api/resources/worklogs`, while `GET /api/resources/dashboard` and `GET /api/resources/imports` return `200`. `app.js` cleanly invokes `unmount()`/`mount()` across `#/gantt` and `#/resources` and updates `.app-title`. `test_migrations.py` (3/3), `test_static_assets.py` (3/3), and all `tests/projects/*` (18/18) passed. |

## Edge Case & UI/UX Checks
- **Invalid Inputs & Validation (`csv_service.py` / `service.py`):**
  - Non-`.csv` extension (`.xlsx`) rejected with `400 INVALID_FILE_TYPE` (tested).
  - Empty file / header-only file rejected with `400 EMPTY_FILE` (code-verified).
  - Missing required columns rejected with `400 MISSING_COLUMNS` (tested).
  - Invalid `Hours` (non-numeric or negative) and invalid `Work date` rejected with `422 VALIDATION_ERROR` and zero rows committed (tested + code-verified).
  - Inverted date filter (`endDate < startDate`) rejected with `400 INVALID_DATE_RANGE`; weekend-only / `0`-capacity ranges guarded against division by zero (`0.0%`).
- **Security & XSS Escaping (`view.js` / `modals.js`):**
  - All CSV-derived and dynamic strings (`fullName`, `username`, `epicLink`, `projectKey`, `projectName`, `issueKey`, `issueSummary`, `workDescription`, `fileName`, filter options, `aria-label` attributes) are consistently escaped via `escapeHtml()`.
  - Admin-only buttons are hidden in UI for `viewer` and strictly enforced server-side via `Depends(require_admin_role)`.
- **Module Lifecycle & Isolation:**
  - `resourcesView.unmount()` clears the search debounce timer, closes the date-range popover, clears `#modal-root` / `#confirm-root`, and nulls `_container` (guarding in-flight `_loadData()` completions from rendering into an unmounted view).
  - `002_resources.sql` is standalone with zero foreign keys to `projects`; `resources.css` scopes all selectors under `.res-*` with zero bleed into `#/gantt`.
- **UI/UX Compliance (`UI/UX Impact: Yes`):**
  - UI/UX Post-Dev Review Cycle 2 (`docs/modules/resources/CR-007-ui-review.md`) passed with all 8 Cycle 1 findings (`UI-001`–`UI-008`) resolved, including vertical workspace scrolling, uniform `44px` `Style — Outlined` filter controls, search focus/caret preservation, WCAG `tablist`/`tabpanel` keyboard navigation, `aria-sort`, progressbar ARIA labels, and mobile drawer labels.

## Defect Log
None. *(0 Critical, 0 High, 0 Medium bugs found.)*

## Non-Blocking Notes / Backlog Suggestions
- **Low — `modals.js` Escape listener cleanup on route unmount:** If a user navigates away via browser Back/Forward while an Import/History modal is open, `resourcesView.unmount()` clears `#modal-root`/`#confirm-root` without explicitly calling `detachModalEsc()`/`detachConfirmEsc()`. Exporting a `closeResourcesModals()` helper from `modals.js` and calling it in `view.js:unmount()` (and optionally on role switch from `admin` → `viewer`) would make listener cleanup airtight.
- **Low — `csv_service.py` finite float guard:** Adding `math.isfinite(hours_val)` alongside `hours_val < 0` would guard against pathological `"NaN"` / `"Inf"` strings in the `Hours` column.
- **Low — Expanded unit test coverage:** Consider adding dedicated unit cases in `tests/resources/test_resources_api.py` for empty-body CSV, negative `Hours`, UTF-8 BOM + multi-line quoted `Work Description`, and weekend-only (`0` weekday) date range filters in a future sprint.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review / Demo)*
- **Action Required:** Present CR-007 (`#/resources` Resources & Utilization module) to the Client for Sprint Review sign-off and live browser walkthrough (`Ctrl + Shift + R` hard refresh for `?v=8` assets).
