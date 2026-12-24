# QA Verification Report: CR-008 - Resources UX Refinements, Epic Drill-Down Chips, Date Range Fix & Global Bottom-Right Toasters

## Metadata
- **Source CR:** `docs/change-requests/CR-008.md` (`Status: Approved`)
- **Source Plan:** `docs/modules/resources/CR-008-plan.md`
- **Source UI/UX Spec & Review:** `docs/modules/resources/CR-008-design.md`, `docs/modules/resources/CR-008-ui-review.md` (`PASS`, Cycle 1)
- **Date:** `2026-12-24`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
CR-008 has passed independent QA verification across all 6 Acceptance Criteria (`AC-1` through `AC-6`), edge cases, XSS/input safety, role-based access controls, manual CSS preservation, and Design System documentation updates. All `29/29` automated backend, migration, and static-asset tests pass with zero regressions, and the live Uvicorn HTTP smoke probe confirms `200 OK` responses across the dashboard API and `?v=9` cache-busted static assets. The build is cleared for **Client Sprint Review / Demo**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration / Migration / Static Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `29 passed, 1 warning in 1.85s` (exit code `0`): `tests/projects/test_domain.py` (6), `tests/projects/test_excel_api.py` (4), `tests/projects/test_projects_api.py` (8), `tests/resources/test_resources_api.py` (5 — incl. `test_combined_fiscal_year_and_date_range_filters` & `test_epic_link_filter_named_and_no_epic_with_combined_filters`), `tests/test_migrations.py` (3), `tests/test_static_assets.py` (3). |
| Live HTTP Smoke Probe | Uvicorn on `127.0.0.1:8099` (`?v=9`) | `Pass` | `200 OK` verified on `GET /`, `GET /api/resources/dashboard` (viewer), `GET /api/resources/dashboard?fiscalYear=FY27&startDate=2026-12-01&endDate=2026-12-02` (viewer), and `?v=9` assets (`tokens.css`, `shell.css`, `resources.css`, `app.js`, `view.js`) with `no-cache`. |
| Post-Dev Architecture & UI/UX Reviews | Planner Code Review & `CR-008-ui-review.md` | `Pass` | Both returned `PASS` with `0` findings. |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Work Date Range & Fiscal Year combined filtering and clear without `[object Object]` error | `Pass` | `static/js/modules/resources/view.js` (`_bindFilterEvents`) destructures `(_id, { startDate, endDate } = {})` matching `bindDateRangeControls` in `dateRange.js` (lines 318 & 327), sending valid `YYYY-MM-DD` strings or omitting params on clear (`api.js`). `test_combined_fiscal_year_and_date_range_filters` passes for combined `FY27 + 2026-12-01..2026-12-02` (`weekdays=2`, `capacityHoursPerPerson=16.0`), non-overlapping `FY26` (`200 OK`, `0` rows), single-date `startDate`, and malformed `[object Object]` (`400 INVALID_DATE`). Live HTTP probe returned `200 OK` on combined FY + date range query. |
| `AC-2` | Remove `Epic Exceptions Only` toggle & generalize non-clickable **Compliance Issues** KPI card | `Pass` | `#res-epic-toggle` and `.res-toggle-chip*` are completely removed from `view.js`, `api.js`, and `resources.css`. `service.py` returns `complianceIssueCount`, `complianceIssuePeople`, `complianceIssueHours` (alongside backward-compatible `epicException*` fields, asserted in `test_resources_api.py`). `_renderKpis()` renders a non-clickable `<article class="res-kpi-card">` titled **Compliance Issues** with `"No compliance issues"` when `0` and `"{N} issue(s) · {H} h · {P} resource(s)"` when `> 0`. Navigation remains via `#res-tab-exceptions` and `#res-jump-exceptions`. |
| `AC-3` | Clickable `Epic Link` drill-down (including `(No Epic)`) preserving active filters & switching to *Utilization by Person* | `Pass` | `router.py` & `service.py` support `epicLink`, translating `"(No Epic)"` to `TRIM(COALESCE(epic_link, '')) = ''` and named epics to parameterized `TRIM(epic_link) = ?`. `_renderEffortTab()` renders every `Epic Link` cell (including `(No Epic)`) as a native `<button type="button" class="res-epic-link-btn">` with escaped `data-epic-link` and `aria-label`; click handler sets `this._filters.epicLink`, preserves all other filters, switches `this._activeTab = 'people'`, and reloads. `test_epic_link_filter_named_and_no_epic_with_combined_filters` passes for named Epic, `(No Epic)`, and combined filters. |
| `AC-4` | Active `Epic Link` Selected Filter Chip display, dismissal, and `Reset` behavior | `Pass` | `_renderActiveEpicChip()` renders `#res-epic-chip` (`class="ds-filter-chip is-selected"`) exclusively for `this._filters.epicLink` (not other filters), styled per `chips.md` (`#2B2B2B` pill, `#FFFFFF` text & `12px` `×` icon, `30px` min-height, `340px` desktop / `calc(100vw - 110px)` mobile truncation). Rendered outside tab content so it remains visible and dismissible even at `0` filtered rows. Click or `Backspace`/`Delete` clears only `epicLink` and restores focus to `#res-tab-{activeTab}`; `Reset` (`#res-reset-filters`) clears all filters including `epicLink`. |
| `AC-5` | Standard DataTable headers only across Resources tables, manual CSS preservation, dead code cleanup, and `chips.md` index | `Pass` | `resources.css` updates `.res-table thead` (`#FFFFFF` background, `background-image: var(--color-gradient-brand)` `100% 2px` bottom divider preventing horizontal scroll clipping) and `.res-table thead th` (`16px` SemiBold `#333333`, `text-transform: none`, right-aligned `th.num`). Untouched preservation verified for `.res-table tbody td`, `.res-person-name`, and `shell.css` `.brand-pmo` & bordered `.badge-*` classes. Unused `.res-window-pill`, `.res-toggle-chip*`, and `rangeLabel` removed. `Roles/UIUX/README.md` indexes `components/chips.md`. |
| `AC-6` | Global bottom-right timed toaster alerts & zero `CR-001`–`CR-007` regressions | `Pass` | `shell.css` anchors `.toast-container` at `bottom: 24px; right: 24px; z-index: 600; flex-direction: column-reverse; pointer-events: none;` (desktop) and `bottom: 16px; left: 16px; right: 16px; width: auto;` (`< 576px`), with `.ds-alert { pointer-events: auto; }`. `alerts.js` preserves `MAX_TOASTERS = 3`, `5000ms` auto-dismiss, hover/focus timer pause/resume, manual `×` dismiss, XSS escaping, and ARIA live-region roles. `Roles/UIUX/components/alerts.md` updated to bottom-right default. All `29/29` tests across `CR-001`–`CR-008` pass. |

## Edge Case & UI/UX Checks
- **Edge Cases / Permissions / Security:**
  - **SQL Injection & XSS:** Backend `epic_link` filter uses parameterized SQL (`TRIM(epic_link) = ?`); frontend `view.js` escapes `epicLink` with `escapeHtml()` in button text, `data-epic-link`, `title`, and `aria-label`; `alerts.js` escapes toaster messages via `escapeHtml()`.
  - **Zero-Result & Non-Overlapping Filters:** Non-overlapping `fiscalYear` + `startDate`/`endDate` returns `200 OK` with `0` rows; `.res-active-chips-row` stays mounted and dismissible when combined filters yield `0` rows.
  - **RBAC (`X-PMO-Role`):** `viewer` role has read-only access to `/api/resources/dashboard` (verified in pytest and live smoke probe) and receives `403` on mutating endpoints (`test_resources_rbac_and_validation_errors`).
- **UI/UX Compliance (`UI/UX Impact: Yes`):**
  - Matches `docs/modules/resources/CR-008-design.md` and `docs/modules/resources/CR-008-ui-review.md` (`PASS`, Cycle 1).
  - Keyboard navigation (`Tab`, `Enter`/`Space`, `Backspace`/`Delete` on chip with focus restoration, `ArrowLeft`/`ArrowRight` on tabs) and visible `2px solid #5236AB` `:focus-visible` outlines verified.

## Defect Log
None.

## Non-Blocking Notes / Backlog Suggestions
None.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
- **Action Required:** Present CR-008 for Client Sprint Review and Demo; all 6 Acceptance Criteria and regression suites are verified passing with zero open defects.
