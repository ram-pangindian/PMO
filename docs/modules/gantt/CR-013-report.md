# QA Verification Report: CR-013 - Resources Leaver Filtering, Gantt Outlined Layout & Zoom/Resize Enhancements, and Static Global Header Title

## Metadata
- **Source CR:** `docs/change-requests/CR-013.md`
- **Source Plan:** `docs/modules/gantt/CR-013-plan.md`
- **Date:** `2026-12-25`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
CR-013 has been independently verified against `docs/change-requests/CR-013.md`, `docs/modules/gantt/CR-013-plan.md`, and `docs/modules/gantt/CR-013-design.md`. All **7 of 7 Acceptance Criteria (`AC-1`–`AC-7`)** pass with **0 Critical, 0 High, and 0 Medium defects**, **40/40** automated pytest tests passing with zero regressions across `CR-001`–`CR-012`, and all live `?v=16` HTTP smoke checks returning `200 OK`. The build is **cleared for Sprint Review / Client Demo**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration / Migration / Static Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `40 passed, 0 failed, 1 warning in 3.24s` (exit code `0`). Includes 3 new CR-013 tests (`test_cr013_leaver_detection_default_exclusion_and_toggle`, `test_cr013_all_leaver_dataset_preserves_total_stored_rows`, `test_cr013_static_global_header_title_and_cache_bust`), `test_zero_cross_module_imports_in_core_and_shared`, `test_static_assets.py` (3/3), and full `CR-001`–`CR-012` regression suite. |
| Live HTTP Smoke Probe (`?v=16`) | Uvicorn `http://127.0.0.1:8767` probe against `/`, static JS/CSS assets, and `/api/resources/dashboard?includeLeavers=false` | `Pass` | `200 OK` on `/` (`PMO PLATFORM`, `?v=16`), `app.js?v=16`, `gantt.css?v=16` (`.gantt-header`, `.gantt-filter-card`, `.ds-toggle-group`, `.ds-toggle-btn`, `.gantt-col-resizer`, `.zoom-day`), `resources.css?v=16` (`.res-leavers-toggle`), `resources/{api,view}.js`, `shared/fiscalYear.js`, `gantt/{view,timeline}.js`, and `/api/resources/dashboard?includeLeavers=false` (`totalStoredRows=21694`). |
| Pre-QA Review Gates | Planner Post-Dev Review & UI/UX Review (`CR-013-ui-review.md`, Cycle 1) | `Pass` | Both gates passed with `0` blocking defects (2 non-blocking UI polish notes logged). |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Resources trailing-`[X]` leaver detection (case-insensitive, trimmed) and default exclusion across all 5 KPIs, Compliance banner, and all 3 tabs | `Pass` | `is_leaver_name()` (`app/modules/resources/service.py:61-62`) matches only trimmed trailing `[x]`/`[X]`; `GET /api/resources/dashboard` defaults `includeLeavers=False` (`router.py:22`) and filters both `active_time_rows` (capacity/period bounds) and `rows` (KPIs, exceptions, `byPerson`, `byEpic`, `byProject`). `resources/view.js:50,204` defaults `includeLeavers: false` (checkbox unchecked). Verified by `test_cr013_leaver_detection_default_exclusion_and_toggle` (PASSED) and live `GET /api/resources/dashboard?includeLeavers=false` (`200 OK`). |
| `AC-2` | Toggling **"Include leavers?"** immediately recalculates KPIs/tabs/banner; clicking **Reset** returns checkbox to Unchecked non-destructively | `Pass` | `resources/view.js:699-715` wires `#res-include-leavers` change to reload with `includeLeavers=true` (`resources/api.js:14`), counts `Boolean(f.includeLeavers)` in `hasActiveFilters` so `Reset` appears, and resets `includeLeavers: false` on Reset without deleting DB rows. Verified by `test_cr013_leaver_detection_default_exclusion_and_toggle` and `test_cr013_all_leaver_dataset_preserves_total_stored_rows`. |
| `AC-3` | Gantt page header (`Gantt Chart` + `Export Excel` only), removal of `New Project`/`Import Excel`/row hover Edit & Delete icons, Project Drawer preserved on title click, and `Go to Projects` Empty Workspace state | `Pass` | `gantt/view.js:69-88` renders `.gantt-header` with `Gantt Chart` left and only `Export Excel` dropdown right. `gantt/timeline.js:244-265` removes `.row-quick-actions` while keeping `.project-title-btn` wired to `openProjectDrawer` (Admin Edit / Viewer Read-Only). `gantt/timeline.js:167-179` renders single `Go to Projects` CTA navigating to `#/projects` when `totalCount === 0`. |
| `AC-4` | Gantt `Style — Outlined` 2-row filter card matching `#/projects` (Row 1: FY + 6 multi-selects w/ searchable Client Engagement + Reset; Row 2: Search + Group By + Zoom toggle) | `Pass` | `gantt/view.js` and `gantt.css` implement `.gantt-filter-card` matching `#/projects`: Row 1 has outlined `Fiscal Year`, `SBU`, `Technology`, `Charging Type`, searchable `Client Engagement`, `Status`, `RAG Health`, and `44px` `Reset`; Row 2 has outlined `Search`, outlined `Group by`, and `.ds-toggle-group.gantt-zoom-toggle`. |
| `AC-5` | 5-segment `D \| W \| M \| QTR \| FY` Toggle Button Group conforming to `buttons.md`, default `M`, Day/Week scales, and auto-scroll to Today | `Pass` | `gantt/view.js` renders `role="group"` `.ds-toggle-group` (`D \| W \| M \| QTR \| FY`, `aria-pressed`, full `aria-label`/`title`, default `state.zoom = 'month'`). `shared/fiscalYear.js` implements `'day'` (`32px`/day, weekend tint, CSS gradient `.zoom-day` grid lines) and `'week'` (`10px`/day = `70px`/week). `gantt/view.js` centers `scale.todayX` on `#gantt-scroll-wrapper` when switching to `D`/`W` if `todayX !== null`. |
| `AC-6` | Resizable & `localStorage`-persisted `Project / Lifecycle Phase` column with safe min/max bounds, fixed `Status`/`RAG`/`%`, and double-click reset | `Pass` | `gantt/timeline.js` mounts `#gantt-col-resizer` (`role="separator"`, `aria-orientation="vertical"`, `tabindex="0"`). `gantt/view.js` enforces desktop `[320, min(760, 60vw)]` and tablet `[240, min(520, 55vw)]` bounds, clamps invalid `pmo_gantt_left_pane_width` values from `localStorage`, persists on drag end, resets to `420px` on `dblclick` or `Enter`/`0`, and supports keyboard resizing. |
| `AC-7` | Global header static `PMO PLATFORM` title across all routes & zero regressions across `CR-001`–`CR-012` | `Pass` | `static/index.html:26` renders static `<h1 class="app-title">PMO PLATFORM</h1>` with `?v=16` cache bust; `static/js/app.js` contains zero per-route title overrides. Verified by `test_cr013_static_global_header_title_and_cache_bust` and 40/40 pytest pass. |

## Edge Case & UI/UX Checks
- **Edge Cases / Permissions:** Verified trailing `[X]` precision (`Jane Doe [X]`, `John Roe [x]  ` vs `[X] Prefix Name`, `Mid [X] Name`, `Eve (X)`), all-leaver `totalStoredRows > 0` preservation, corrupted/out-of-bounds `localStorage` width clamping, CSS-gradient Day zoom performance under `All Fiscal Years`, and Admin/Viewer RBAC.
- **UI/UX Compliance (`UI/UX Impact: Yes`):** Passed `docs/modules/gantt/CR-013-ui-review.md` (Cycle 1) with `0` blocking defects.

## Defect Log
None.

## Non-Blocking Notes / Backlog Suggestions
- **NB-01 (Low / Cleanup, from `UI-001`):** Orphaned legacy CSS selectors `.gantt-project-row.is-cancelled .row-quick-actions` (`static/styles/modules/gantt.css`) and `.zoom-segmented` / `.zoom-btn` (`static/styles/shell.css`) can be pruned in a future housekeeping pass.
- **NB-02 (Low / UX Polish, from `UI-002`):** Consider adding a `title` tooltip on `<label class="ds-checkbox-label res-leavers-toggle">` explaining trailing `[X]` leaver detection.
- **NB-03 (Demo Checklist):** Spot-check live pointer drag/double-click of `#gantt-col-resizer` and horizontal auto-scroll to `Today` on `D`/`W` zoom in the browser during Client Sprint Review.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
- **Action Required:** Present CR-013 in Sprint Review / Demo and request Client sign-off.


---

## Revision 2 QA Verification Addendum — Gantt Outer Workspace Spacing Parity (`T-09`, `FR-7`, `AC-8`)

### Metadata
- **Source CR:** `docs/change-requests/CR-013.md` *(Revision 2)*
- **Source Plan:** `docs/modules/gantt/CR-013-plan.md` *(Revision 2 Addendum — `T-09`)*
- **Date:** `2026-12-25`
- **QA Cycle:** `1` *(Revision 2)*
- **Verdict:** `PASS`

### Automated Suite & Smoke Check (Revision 2)
| Suite / Check | Command / Probe | Result | Notes |
|---|---|---|---|
| Full Pytest Regression Suite | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `40 passed, 0 failed, 1 warning in 3.88s` (exit code `0`). Updated `test_cr013_static_global_header_title_and_cache_bust` verifies `?v=17` (and absence of `?v=16`), `class="gantt-workspace"` in `gantt/view.js`, and `.gantt-workspace` + `scrollbar-gutter: stable;` in `gantt.css`. |
| Live HTTP Smoke Probe (`?v=17`) | Uvicorn `http://127.0.0.1:8768` | `Pass` | `200 OK` on `/` (`?v=17`, `PMO PLATFORM`, `gantt.css?v=17`, `app.js?v=17`), `/static/styles/modules/gantt.css?v=17`, and `/static/js/modules/gantt/view.js`. |
| Pre-QA Review Gates | Planner Post-Dev Review & UI/UX Review (`CR-013-ui-review.md` Rev 2 Addendum) | `Pass` | Both passed with `0` blocking defects. |

### Acceptance Criteria Traceability (Revision 2)
| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-8` | Gantt outer workspace spacing parity with `#/projects` & `#/resources` and viewport-locked internal scrolling without double vertical scrollbar | `Pass` | `static/js/modules/gantt/view.js` wraps `.gantt-header`, `.gantt-filter-card`, and `.gantt-container` in `<div class="gantt-workspace" id="gantt-workspace">`. `static/styles/modules/gantt.css` applies exact inset parity (`padding: 4px 12px 0 4px`, `margin-right: -24px`, `width: calc(100% + 24px)`, `gap: 16px`, `scrollbar-gutter: stable`) matching `.prj-workspace` & `.res-workspace` (`20px` top, `28px` left, `12px + S` right, `16px` gap) while keeping `.gantt-container` (`flex: 1; min-height: 0; overflow: hidden;`) viewport-locked with internal `.gantt-scroll-wrapper` scrolling. Mobile (`<= 575px`) applies `-16px` bleed (`padding: 4px 16px 0 4px`) and `.gantt-container { min-height: 320px; }`. |

### Defect Log (Revision 2)
None.

### Handoff Decision (Revision 2)
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review / Final Sign-Off)*


---

## Revision 3 QA Verification Addendum — Resources Persistent Reset Button Parity (`T-10`, `FR-8`, `AC-9`)

### Metadata
- **Source CR:** `docs/change-requests/CR-013.md` *(Revision 3)*
- **Source Plan:** `docs/modules/gantt/CR-013-plan.md` *(Revision 3 Addendum — `T-10`)*
- **Date:** `2026-12-25`
- **QA Cycle:** `1` *(Revision 3)*
- **Verdict:** `PASS`

### Automated Suite & Smoke Check (Revision 3)
| Suite / Check | Command / Probe | Result | Notes |
|---|---|---|---|
| Full Pytest Regression Suite | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `40 passed, 0 failed, 1 warning in 3.94s` (exit code `0`). Updated `test_cr013_static_global_header_title_and_cache_bust` verifies `?v=18` (and absence of `?v=17`), `_hasActiveFilters()`, and unconditional `#res-reset-filters` rendering in `resources/view.js`. |
| Live HTTP Smoke Probe (`?v=18`) | Uvicorn `http://127.0.0.1:8769` | `Pass` | `200 OK` on `/` (`?v=18`, `PMO PLATFORM`, `resources.css?v=18`, `app.js?v=18`), `/static/styles/modules/resources.css?v=18`, and `/static/js/modules/resources/view.js`. |
| Pre-QA Review Gates | Planner Post-Dev Review & UI/UX Review (`CR-013-ui-review.md` Rev 3 Addendum) | `Pass` | Both passed with `0` blocking defects. |

### Acceptance Criteria Traceability (Revision 3)
| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-9` | Persistent disabled/enabled Reset button in `#/resources` filter bar with zero horizontal shift on **"Include leavers?"** | `Pass` | `static/js/modules/resources/view.js` adds `_hasActiveFilters()` and unconditionally renders `#res-reset-filters` beside `.res-leavers-toggle` with `${hasActiveFilters ? '' : 'disabled'}`. Search `input` syncs `resetBtn.disabled` immediately before debounce; Reset click clears pending `_searchTimer`, restores all defaults (including `includeLeavers: false`), and re-disables Reset. `static/styles/modules/resources.css` sets `.res-reset-btn { height: 44px; flex-shrink: 0; }`. |

### Defect Log (Revision 3)
None.

### Handoff Decision (Revision 3)
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review / Final Sign-Off)*
