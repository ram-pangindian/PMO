# Implementation Plan: CR-013 - Resources Leaver Filtering, Gantt Outlined Layout & Zoom/Resize Enhancements, and Static Global Header Title

## Metadata
- **Source CR:** `docs/change-requests/CR-013.md`
- **Date:** `2026-12-25`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Summary & Scope Boundaries
- **Objective:** Add non-destructive trailing-`[X]` leaver filtering (`includeLeavers`) to `#/resources`; refactor `#/gantt` to match `#/projects`'s page header and 2-row `Style — Outlined` filter card while removing project creation/import/row-quick-actions, introducing a `D | W | M | QTR | FY` Toggle Button Group (default `M`) with Day/Week scales and auto-scroll to Today, and adding a resizable/persisted `Project / Lifecycle Phase` column; and make the global top-bar title static `PMO PLATFORM` across all routes.
- **Out of Scope:** Deleting/filtering leaver rows during CSV import; adding a leaver DB column or management table; re-introducing New Project / Import Excel in `#/gantt`; modifying `#/projects` card catalog or `#/resources` CSV modals; independently resizing `Status`, `RAG`, or `%` columns.

## Architecture & Contracts
1. **Resources Backend & Frontend (`app/modules/resources/{router.py, service.py}`, `static/js/modules/resources/{api.js, view.js}`, `resources.css`):**
   - `GET /api/resources/dashboard` accepts `includeLeavers: bool = Query(default=False)`.
   - `is_leaver_name(full_name: str) -> bool` returns `bool(full_name and full_name.strip().lower().endswith("[x]"))`.
   - Exclude leaver rows when `include_leavers=False` before computing `period_min`/`period_max`, all 5 KPIs, Compliance banner/exceptions, `byPerson`, `byEpic`, and `byProject`, while keeping `totalStoredRows` as total DB rows so an all-leaver dataset stays in the filtered dashboard view with `"Include leavers?"` visible.
   - Add `"Include leavers?"` `.ds-checkbox-label.res-leavers-toggle` inside `.res-filter-actions` left of `Reset` (default `false`, reset to `false` on Reset, enables Reset when `true`).
2. **Domain-Agnostic Timeline Scale (`static/js/shared/fiscalYear.js`):**
   - Extend `buildTimelineScale` for `'day'` (`32px/day`, Tier 1 `MMM YYYY`, Tier 2 day numbers with weekend tint, CSS-gradient per-day grid lines for `ALL` FYs performance) and `'week'` (`10px/day` = `70px`/week, Tier 1 `MMM YYYY`, Tier 2 week start labels), retaining `'month'`, `'quarter'`, and `'year'`.
3. **Gantt Workspace, Auto-Scroll & Column Resizer (`static/js/modules/gantt/{view.js, timeline.js}`, `gantt.css`):**
   - Page header (`.gantt-header`): `Gantt Chart` left + `Export Excel` dropdown right only. Empty Workspace state renders single `Go to Projects` CTA (`ctx.navigate('projects')`).
   - 2-row `Style — Outlined` filter card (`.gantt-filter-card`) matching `#/projects`: Row 1 = FY + 6 multi-select triggers + Reset; Row 2 = Search + outlined `Group by` + 5-segment `D | W | M | QTR | FY` Toggle Button Group (`.ds-toggle-group.gantt-zoom-toggle`, `44px` height, `role="group"`, `aria-pressed`, default `M` / `'month'`).
   - Auto-scroll `.gantt-scroll-wrapper` horizontally to center `scale.todayX` when switching to `'day'` (`D`) or `'week'` (`W`) and `todayX !== null`.
   - Remove `.row-quick-actions` (hover Edit/Delete icons); keep `.project-title-btn` opening Project Drawer.
   - Draggable `.gantt-col-resizer` on `.gantt-header-line .col-name` updating `--left-pane-width` on `.gantt-container` (`default: 420px`, desktop `[320px, min(760px, 60vw)]`, tablet `[240px, min(520px, 55vw)]`), persisted in `localStorage` (`pmo_gantt_left_pane_width`) with safe clamping, double-click reset, and keyboard resize.
4. **Global Header & Cache Bust (`static/index.html`, `static/js/app.js`):**
   - Static `<h1 class="app-title">PMO PLATFORM</h1>`, remove per-route dynamic title override in `app.js`, bump `?v=15` → `?v=16`.

## Task Breakdown
- **T-01:** UI/UX Design Spec (`docs/modules/gantt/CR-013-design.md`).
- **T-02:** Resources backend leaver detection & `includeLeavers` query param (`router.py`, `service.py`).
- **T-03:** Resources frontend `"Include leavers?"` checkbox, API wiring & Reset state (`api.js`, `view.js`, `resources.css`).
- **T-04:** Shared `fiscalYear.js` `day` (`D`) and `week` (`W`) timeline scales.
- **T-05:** Gantt workspace refactor — header, outlined filter card, `D | W | M | QTR | FY` toggle & auto-scroll, action cleanup, and persisted column resizer (`gantt/view.js`, `gantt/timeline.js`, `gantt.css`).
- **T-06:** Global static `PMO PLATFORM` title & `?v=16` cache bust (`index.html`, `app.js`).
- **T-07:** Automated pytest coverage (`test_resources_api.py`, `test_projects_api.py`).
- **T-08:** Post-Build Planner & UI/UX Reviews + QA Verification.


---

## Revision 2 Addendum — Gantt Outer Workspace Spacing Parity (`FR-7`, `AC-8`)

### T-09: Gantt Outer Workspace Wrapper & Spacing Parity (`AC-8`)
- **Target Files:** `static/js/modules/gantt/view.js`, `static/styles/modules/gantt.css`, `static/index.html` (`?v=17`), `tests/projects/test_projects_api.py`
- **Objective:**
  1. Wrap `createWorkspaceMarkup()` in `static/js/modules/gantt/view.js` inside `<div class="gantt-workspace" id="gantt-workspace">...</div>`.
  2. Add `.gantt-workspace` in `static/styles/modules/gantt.css` with `flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; scrollbar-gutter: stable; margin-right: -24px; width: calc(100% + 24px); padding: 4px 12px 0 4px; display: flex; flex-direction: column; gap: 16px;` (mobile `<= 575px`: `margin-right: -16px; width: calc(100% + 16px); padding: 4px 16px 0 4px;`, `.gantt-container { min-height: 320px; }`). Do NOT apply `.gantt-workspace > * { flex-shrink: 0; }` so `.gantt-container` flex-fills the remaining viewport height with zero outer scrollbar on desktop/tablet.
  3. Bump `?v=16` → `?v=17` in `static/index.html` and update `test_cr013_static_global_header_title_and_cache_bust` in `tests/projects/test_projects_api.py`.


---

## Revision 3 Addendum — Resources Persistent Reset Button Parity (`FR-8`, `AC-9`)

### T-10: Resources Persistent Disabled/Enabled Reset Button (`AC-9`)
- **Target Files:** `static/js/modules/resources/view.js`, `static/styles/modules/resources.css`, `static/index.html` (`?v=18`), `tests/projects/test_projects_api.py`
- **Objective:**
  1. Add `_hasActiveFilters()` on `resourcesView`, unconditionally render `#res-reset-filters` with `${hasActiveFilters ? '' : 'disabled'}` inside `.res-filter-actions`, sync `resetBtn.disabled` immediately on search `input`, and clear `this._searchTimer` on Reset click.
  2. Add `flex-shrink: 0;` to `.res-reset-btn` in `static/styles/modules/resources.css`.
  3. Bump `?v=17` → `?v=18` in `static/index.html` and update `test_cr013_static_global_header_title_and_cache_bust`.
