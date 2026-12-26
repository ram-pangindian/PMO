# QA Verification Report: CR-014 - Global Header CGI SVG Logo, Projects ↔ Gantt Filter Sync, Charging Type Label Fix & "Jump to Gantt" Focused Project Filter

## Metadata
- **Source CR:** `docs/change-requests/CR-014.md`
- **Source Plan:** `docs/modules/projects/CR-014-plan.md`
- **Date:** `2026-12-25`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
CR-014 passes QA Cycle 1 with `6/6` Acceptance Criteria (`AC-1`–`AC-6`) verified, `0` Critical/High/Medium defects, and `42/42` automated backend, migration, architecture-isolation, and static-asset tests passing. Both Post-Dev Planner Code Review and UI/UX Review passed with zero blocking issues, and live Uvicorn HTTP smoke checks confirmed `200 OK` delivery for all updated `?v=19` assets including `CGI_logo_color_rgb.svg` and `filterStore.js`. The build is cleared for Client Sprint Review.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `42 passed, 0 failed, 1 warning in 4.79s` (exit code `0`). Includes new CR-014 tests `test_cr014_export_focused_project_by_id` (`tests/projects/test_excel_api.py`) and `test_cr014_static_logo_label_filter_store_and_focus_overlay` (`tests/projects/test_projects_api.py`), plus all `CR-001`–`CR-013` regression tests. |
| Architecture & Migration Guardrails | `tests/test_migrations.py` *(via pytest)* | `Pass` | Confirmed `test_zero_cross_module_imports_in_core_and_shared` passes; `filterStore.js` resides in `static/js/modules/projects/` (`ADR-013`), keeping `app/core/` and `static/js/shared/` 100% domain-agnostic. |
| Live HTTP Smoke Probe | Uvicorn `http://127.0.0.1:8770` (`?v=19`) | `Pass` | Verified `200 OK` on `/`, `/static/assets/CGI_logo_color_rgb.svg`, `/static/styles/shell.css?v=19`, `/static/styles/modules/gantt.css?v=19`, `/static/js/modules/projects/filterStore.js`, `/static/js/modules/projects/view.js`, and `/static/js/modules/gantt/view.js`. |
| Post-Dev Reviews | Planner Code Review & UI/UX Review (`CR-014-ui-review.md`) | `Pass` | Both reviews passed with `0` blocking defects (1 non-blocking polish note `UI-001` logged below). |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Global header replaces `"CGI"` text with clickable `CGI_logo_color_rgb.svg` linking to `#/projects` with `aria-label="CGI PMO Platform — Home"`, preserving divider and static `PMO PLATFORM` title. | `Pass` | Verified in `static/index.html` (`<a href="#/projects" class="brand-mark" aria-label="CGI PMO Platform — Home"><img src="/static/assets/CGI_logo_color_rgb.svg" alt="" class="brand-logo" aria-hidden="true" /></a>`, followed by `.header-divider` and `<h1 class="app-title">PMO PLATFORM</h1>`), `static/styles/shell.css` clear-space compensation (`48px` height, `margin: 0 -11px`, mobile `42px`), `?v=19` cache-bust, live `200 OK` SVG fetch, and `test_cr014_static_logo_label_filter_store_and_focus_overlay`. |
| `AC-2` | `#/projects` outlined filter bar displays exact `"Charging Type"` label (replacing `"Charging"`) and filters accurately. | `Pass` | Verified in `static/js/modules/projects/view.js` (`MULTI_FILTER_META().chargingType.label === 'Charging Type'`), matching `static/js/modules/gantt/view.js`. Both floating `.outlined-label` and button `aria-label` render `"Charging Type"`. Verified by `test_cr014_static_logo_label_filter_store_and_focus_overlay`. |
| `AC-3` | Both `#/projects` and `#/gantt` default Fiscal Year to Current FY; Search + 7 filters sync bidirectionally in-memory; view-specific controls (`Sort by`/pagination; `Group by`/`Zoom`) and `#/resources` stay independent; Reset syncs across both views; browser reload resets to defaults. | `Pass` | Verified `static/js/modules/projects/filterStore.js` holds pure in-memory state for all 8 criteria (`search`, `fiscalYear`, `sbu`, `technology`, `chargingType`, `clientEngagementId`, `status`, `ragHealth`) with `initSharedFilters(currentFiscalYear)`, monotonic `version` counter, and `resetSharedFilters`. Both `projects/view.js` and `gantt/view.js` bind all 8 controls and Reset to `filterStore`; `projects/view.js` resets `state.page = 1` when `getFilterVersion()` changes externally; `Sort by`, `Group by`, and `Zoom` remain local; `static/js/modules/resources/view.js` does not import `filterStore` and keeps its own `_filters`. |
| `AC-4` | Clicking **"Jump to Gantt"** isolates the selected project on `#/gantt`, renders `Active filter: [Project: <Code> — <Name> ×]`, auto-expands lifecycle phases, and temporarily adjusts timeline FY window if out-of-FY. | `Pass` | Verified `projects/view.js` navigates via `navCtx.navigate('gantt', { focus: projectId })`. `gantt/view.js` (`applyDeepFocus`) fetches `projectsApi.getProject(focusId)` into Gantt-only `state.focusedProject`, adds `projRes.value.id` to `state.expandedProjects`, renders `#gantt-active-chips-row` (`Active filter:`) + `#gantt-focus-chip` (`Project: <Code> — <Name>`) between `.gantt-filter-card` and `.gantt-container`, and applies `computeEffectiveFiscalYear(state.focusedProject, state.filters.fiscalYear)` to `renderState.filters.fiscalYear` without mutating synced filters. |
| `AC-5` | Dismissing the focus chip (click `×`, `Enter`, `Space`, `Backspace`, or `Delete`) restores synced `#/gantt` filters; returning to `#/projects` while focused keeps `#/projects` filters intact; changing any `#/gantt` portfolio filter clears the focus chip cleanly. | `Pass` | Verified `#gantt-focus-chip` `<button>` click (and native `Enter`/`Space`) plus `Backspace`/`Delete` keydown invoke `clearFocusOverlay({ reload: true, moveFocus: true })`, clearing `state.focusedProject`, moving focus to `#search-input`, and reloading synced `state.filters`. `filterStore` is never mutated by `applyDeepFocus`, and `ganttView.unmount()` clears `state.focusedProject` only. All `#/gantt` filter handlers (multi-select checkboxes, `#search-input`, `#search-clear`, `#fy-select`, and `Reset`) explicitly clear `state.focusedProject` and hide the chip row. |
| `AC-6` | Edge cases (`Cancelled` muted styling, 0 lifecycle phases, invalid `?focus=<unknown>` graceful fallback, focused `"Export Filtered View"` = `1 matching project(s)`, Admin/Viewer role switching) succeed with zero regressions to `CR-001`–`CR-013`. | `Pass` | Verified: `Cancelled` projects retain `.is-cancelled` muted/grayscale styles on focused Gantt rows; 0-phase projects expand cleanly with empty phase iteration; invalid `?focus=<unknown>` triggers `Promise.allSettled` fallback (`state.focusedProject = null`, no orphaned chip, warning toast); focused export shows `1 matching project(s)` and passes `projectId` to `GET /api/projects/excel/export` (verified by `test_cr014_export_focused_project_by_id` covering focused override, `scope=all` ignoring `projectId`, and missing ID returning `400 EMPTY_EXPORT`); `onRoleChange` preserves synced filters and active focus chip on both views; full `42/42` pytest suite passed. |

## Edge Case & UI/UX Checks
- **Edge Cases / Permissions:**
  - **RBAC (`X-PMO-Role`):** `viewer` can navigate via header CGI logo, sync/reset filters, jump to Gantt, inspect focused projects, and export Excel (`filtered` with `projectId` and `all`), while write endpoints (`POST`/`PUT`/`DELETE`, reopen, template, import) remain locked with `403 Forbidden` (verified across `test_projects_api.py` and `test_excel_api.py`).
  - **Pagination Guard:** `projects/view.js` compares `lastSyncedVersion` against `getFilterVersion()` on mount and resets `state.page = 1` when filters were changed on `#/gantt`, preventing empty out-of-range pages.
  - **Long Project Names:** `.gantt-focus-chip-label` truncates cleanly with `text-overflow: ellipsis` (`max-width: 420px` desktop, `calc(100vw - 110px)` mobile) with full `title` tooltip and descriptive `aria-label`.
  - **Invalid Focus ID / Deleted Focused Project:** Invalid `?focus=<id>` falls back to portfolio view with warning toast and cleans the query string via `history.replaceState(null, '', '#/gantt')`; deleting a focused project via drawer clears `state.focusedProject` and hides the chip.
- **UI/UX Compliance (`UI/UX Impact: Yes`):** Matches `docs/modules/projects/CR-014-design.md` and passed `docs/modules/projects/CR-014-ui-review.md` (`PASS`, 0 blocking defects), including WCAG accessibility attributes, focus-visible rings, keyboard dismissal, and `< 576px` responsive rules.

## Defect Log
None.

## Non-Blocking Notes / Backlog Suggestions *(Optional)*
- **UI-001 (`Low` — Carried from UI/UX Review):** In `static/styles/modules/gantt.css`, `.gantt-focus-chip-close` does not constrain its inner SVG size, so `Icons.dismiss()` renders at `16px × 16px` instead of `12px × 12px` per `Roles/UIUX/components/chips.md` and `#/resources`. Visual alignment and contrast remain clean with no functional impact; consider constraining `.gantt-focus-chip-close svg` to `12px × 12px` (or reusing `.ds-filter-chip-close`) in a future polish pass.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
- **Action Required:** Present CR-014 to the Client for Sprint Review / Demo and sign-off, noting the single non-blocking `Low` polish suggestion (`UI-001`) for optional future backlog tracking.
