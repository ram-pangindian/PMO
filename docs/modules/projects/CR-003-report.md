# QA Verification Report: CR-003 - Date Range Calendar Picker, Minimalist Alerts, Phase Alignment & Modal Refinements

## Metadata
- **Source CR:** `Change Requests/CR-003.md`
- **Source Plan:** `plans/CR-003-plan.md` *(aligned with `designs/CR-003-design.md`)*
- **Date:** `2026-12-23`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
`CR-003` satisfies all 8 approved Acceptance Criteria (`AC-1` through `AC-8`), including Pattern #3 message-only Toaster & Banner Alerts, the `#FFFFFF` visual calendar-grid Date Range picker (`< MMM ▾ >`, `< YYYY ▾ >`, `S M T W T F S`, `#5236AB` endpoints, `#E6E3F3` range band, `Cancel`/`Set`/`Clear`), `12px`-inset captions without `"Optional"`, whole-integer `0–100` Phase `% Progress` validation with immediate `#B00020` error visuals, mode-conditional Actual Date Range visibility, removal of `Project % Progress` from New/Edit modals, and uniform 3-track Lifecycle Phase alignment. All `18/18` automated `pytest` tests pass with `0` Critical, `0` High, and `0` Medium defects, and all prior Client manual edits and scroll preservation remain intact. The build is cleared for **Business Analyst / Client Sprint Review**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `18/18 passed` (`tests/test_domain.py`: 6, `tests/test_projects_api.py`: 8, `tests/test_excel_api.py`: 4) — full `CR-001` + `CR-002` + `CR-003` coverage |
| E2E / Functional Tests | `N/A` *(Browser E2E deferred per `ADR-006` — Node.js unavailable)* | `N/A` | UI behaviors verified via code inspection of `static/js/alerts.js`, `static/js/dateRange.js`, `static/js/modals.js`, `static/js/icons.js`, and `static/styles/app.css`. |
| Lint / Type Check | `N/A` | `N/A` | Pydantic v2 `PhaseIn.progressPercent: int = Field(default=0, ge=0, le=100)` and strict Python annotations verified. |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Message-only Toaster & Banner Alerts (Pattern #3: `4px` semantic left bar + message only, no heading, no circular badge; Toaster retains `×` & hover/focus pause) | `Pass` | `static/js/alerts.js` renders `.ds-alert` with `.ds-alert-body` only (zero `.ds-alert-badge` or `.ds-alert-heading` elements). Toasters keep `.ds-alert-dismiss`, `5000ms` Timed auto-dismiss with hover/focus pause/resume, stack cap of 3, and ARIA `role="alert"` / `role="status"`. |
| `AC-2` | Visual `#FFFFFF` Date Range calendar popover (`< MMM ▾ >`, `< YYYY ▾ >`, `S M T W T F S`, `#5236AB` circular endpoints, `#E6E3F3` continuous range band, `Cancel`/`Set`/`Clear`) | `Pass` | `static/js/dateRange.js` & `static/styles/app.css` implement the `312px` `#FFFFFF` calendar popover with dual Month (`JAN`–`DEC`) and Year `< ▾ >` controls, 7-column `S M T W T F S` headers, 42-day `role="grid"`, `.is-endpoint` (`#5236AB` circle + `.is-active-endpoint` ring), `.in-range` + `.range-start::after`/`.range-end::after` (`#E6E3F3` band), `Cancel` (Outlined), `Set` (Primary — commits only on click), `Clear` (optional Actual), arrow-key nav, `Escape` → `Cancel`, and `.flip-up`/`.align-right` positioning. |
| `AC-3` | `12px`-inset supporting & error captions aligned with Floating Label / value; zero `"Optional"` copy on Actual Date Range | `Pass` | `static/styles/app.css` applies `padding: 0 12px` to `.outlined-helper`. `static/js/modals.js` uses `'Leave end blank for Ongoing'` on Project and Phase Actual Date Range fields — no `"Optional"` text present. |
| `AC-4` | Phase `% Progress` whole-integer `0–100` enforcement & immediate `#B00020` error state on pasted `1.3`, `-5`, `105`, or blank | `Pass` | `static/js/modals.js` uses `type="text" inputmode="numeric"` on `.ph-pct`, blocks `.`, `,`, `-`, `+`, `e`, `E` on `keydown`, and validates `isValidWholePercent()` live on `input` (applying `.has-error` `#B00020` border/label + `"Enter a whole number from 0 to 100."`) and on Save. Backend verified via `tests/test_projects_api.py::test_reject_non_integer_and_out_of_range_phase_progress` (`400` on `1.3`, `-5`, `105`). |
| `AC-5` | Actual Date Range hidden on New Project (Project Details & Phases) and shown on Edit Project (Project Details & Phases) | `Pass` | `static/js/modals.js` conditionally renders `proj-actual-range` and `ph-actual-${idx}` strictly when `isEdit === true`; New Project displays Planned Date Ranges only and submits `actualStartDate: null, actualEndDate: null`. |
| `AC-6` | `Project % Progress` removed from New & Edit Project modals while phase `% Progress`, Gantt chart, and Viewer Read-Only Detail view remain intact | `Pass` | `.outlined-readonly` `Project % Progress` block removed from New/Edit Project Details in `static/js/modals.js`; individual phase `.ph-pct` inputs remain editable; Gantt chart and `renderReadOnlyDrawer` continue displaying server-calculated `p.progressPercent`. |
| `AC-7` | Uniform Lifecycle Phase alignment (`>= 768px`): `Planned Date Range` left aligns with `Phase Name`; rightmost Date Range right aligns with `% Progress` | `Pass` | `static/styles/app.css` defines `.phase-card` as a 3-track CSS Grid (`32px 1fr 88px; column-gap: 8px;`) where `.phase-fields-row` and `.phase-dates-row` (`grid-column: 2;`) share the identical `1fr` middle track on `>= 768px` and collapse cleanly to `1fr` on `< 576px`. |
| `AC-8` | Full `CR-001` + `CR-002` + `CR-003` regression integrity, scroll preservation, and Client manual edits preserved | `Pass` | All 3 Client manual CSS edits in `static/styles/app.css` verified intact, `savedScrollTop` scroll preservation intact, and `18/18` `pytest` tests pass. |

## Defect Log
None *(0 Critical, 0 High, 0 Medium defects found).*

## Non-Blocking Notes / Backlog Suggestions
- **LOW-001 (Unused CSS & Icon Cleanup):** `.outlined-readonly*` rules, legacy `.form-*` rules, and `Icons.badgeCheck`/`badgeWarn`/`badgeInfo`/`badgeError` are no longer referenced after `CR-003`; safe to prune in a future housekeeping pass.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
