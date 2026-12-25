# QA Verification Report: CR-002 - Project Modal UX Enhancements, Auto-Calculated Progress, Date Ranges & Design System Alerts

## Metadata
- **Source CR:** `Change Requests/CR-002.md`
- **Source Plan:** `plans/CR-002-plan.md` *(aligned with `ADR-007` in `decisions.md` and `designs/CR-002-design.md`)*
- **Date:** `2026-12-23`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
`CR-002` satisfies all 8 approved Acceptance Criteria (`AC-1` through `AC-8`), including modal scroll preservation, server- and client-enforced half-up `% Progress` roll-up from lifecycle phases, `Style — Outlined` Project modal inputs, consolidated Planned and optional Actual Date Range controls (`MM/DD/YYYY – MM/DD/YYYY` and `Ongoing`), standardized application-wide Toaster & Banner Alerts (`Roles/UIUX/components/alerts.md`), and strict preservation of all Client manual edits. All `17/17` automated `pytest` tests pass with zero `CR-001` regressions and `0` Critical, `0` High, and `0` Medium defects. The build is cleared for **Business Analyst / Client Sprint Review**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `17/17 passed` (`tests/test_domain.py`: 6, `tests/test_projects_api.py`: 7, `tests/test_excel_api.py`: 4) — full `CR-001` + `CR-002` coverage |
| E2E / Functional Tests | `N/A` *(Browser E2E deferred per `ADR-006` — Node.js unavailable)* | `N/A` | UI behaviors verified via code inspection of `static/js/alerts.js`, `static/js/dateRange.js`, `static/js/modals.js`, `static/js/app.js`, and `static/styles/app.css`. |
| Lint / Type Check | `N/A` | `N/A` | Pydantic v2 schemas (`app/schemas.py`) and strict Python type annotations verified across `app/`. |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Scroll position preserved in New/Edit Project modal on Add Phase, Reorder Up/Down, Remove Phase, Add/Remove Milestone, and phase `%` typing | `Pass` | `static/js/modals.js` captures `#project-form.scrollTop` before `render()` and restores it synchronously + via `requestAnimationFrame`, scrolling to the first error only when `scrollToFirstError: true` on failed Submit. Typing into `.ph-pct` updates `#project-progress-value` in-place via `updateLiveProgressDisplay()` without invoking `render()`. |
| `AC-2` | No editable project-level `% Progress` input in New/Edit modal; read-only calculated simple average updates live and shows `0 %` for `0` phases | `Pass` | Editable `#f-pct` removed from `static/js/modals.js`; replaced by borderless `.outlined-readonly` block (`#project-progress-value`, `aria-live="polite"`). `calculateAverageProgress()` returns `0` for `0` phases, safely clamps non-finite/empty values, and uses `Math.round(sum / phases.length)`. |
| `AC-3` | Server & Gantt `% Progress` consistency (`[100, 50, 0] → 50%`) across CRUD, Excel Import, Gantt chart, and Viewer Read-Only Detail view | `Pass` | `app/domain.py::calculate_project_progress()` enforces half-up rounding (`math.floor((total / len(phases)) + 0.5)`) in `create_project()`, `update_project()`, and `import_workbook()`. Verified by `test_calculate_project_progress_half_up_and_zero_phases`, `test_auto_calculated_progress_rollup_and_zero_phases`, and `test_all_or_nothing_validation_and_update_existing_toggle`. |
| `AC-4` | All New/Edit Project modal inputs conform to `Style — Outlined` (`form-inputs.md`) with zero mixed `Style — Filled` controls | `Pass` | `static/js/modals.js` and `static/styles/app.css` implement `.outlined-field` / `.outlined-box` / `.outlined-label` (`44px` height, `#FFFFFF` bg, `#A8A8A8` default, `#1C1C1C` hover, `2px #5236AB` focus, `#B00020` error, notched floating labels), `.outlined-readonly` borderless `% Progress`, phase percentage `%` suffix, and `.ds-checkbox-halo` (`18px` box / `36px` halo). |
| `AC-5` | Consolidated required **Planned Date Range** (`MM/DD/YYYY – MM/DD/YYYY`) for Project & Phases, blocking `End < Start` with `#B00020` inline error | `Pass` | `static/js/dateRange.js` renders `renderOutlinedDateRange({ required: true })` with `MM/DD/YYYY – MM/DD/YYYY` formatting, calendar icon, smart upward-flip popover (`spaceBelow < 230`), live `End >= Start` validation disabling `Apply` with inline `#B00020` `role="alert"` error, and ISO `YYYY-MM-DD` persistence. |
| `AC-6` | Consolidated optional **Actual Date Range** supporting Empty, `Start – Ongoing`, `Start – End`, and `Clear` at Project & Phase levels | `Pass` | `static/js/dateRange.js` (`required: false`) supports empty resting label, ongoing (`MM/DD/YYYY – Ongoing`, `actualEndDate = null`), full range (`MM/DD/YYYY – MM/DD/YYYY`), blocks End-without-Start and `End < Start`, and provides a `Clear` button resetting both dates to `''` and returning focus to trigger. |
| `AC-7` | Standardized Alerts (`alerts.md`) across all triggering actions (CRUD, validation, Excel Export/Import, empty export warning, `403`/API errors) | `Pass` | `static/js/alerts.js` implements `#FFFFFF` surface, `4px` semantic left accent bars (`#18A86C`, `#F1A425`, `#5236AB`, `#B00020`), `24px` circular badges, `×` dismiss, Timed (`5000ms`) top-right Toasters (`top: 76px; right: 24px`, max 3 stacked) with hover/focus pause/resume, and full-width Banner Alerts for modal validation/auto-expand notices. |
| `AC-8` | Client manual CSS/domain edits preserved and full `CR-001` regression integrity maintained | `Pass` | Verified all 3 Client manual edits in `static/styles/app.css` remain intact (`.project-title-btn`, `.tier-cell.fy-boundary`, `.grid-column-line.fy-boundary`) as well as `app/domain.py` edits. All `17/17` `pytest` tests pass. |

## Defect Log
None *(0 Critical, 0 High, 0 Medium defects found).*

## Non-Blocking Notes / Backlog Suggestions
- **LOW-001 (Dead Legacy Form CSS):** Unused CR-001 form classes in `static/styles/app.css` can be pruned in a future cleanup pass.
- **LOW-002 (`renderBannerAlert` Optional Dismiss Listener):** Attach a click listener if a future caller enables `dismissible: true`.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
