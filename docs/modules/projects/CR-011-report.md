# QA Verification Report: CR-011 - Projects Module (Card Catalog), Default Landing Page & "Cancelled" Project Status

## Metadata
- **Source CR:** `docs/change-requests/CR-011.md`
- **Source Plan:** `docs/modules/projects/CR-011-plan.md`
- **Date:** `2026-12-24`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
**CR-011** has passed independent QA verification on **Cycle 1** with **7/7 Acceptance Criteria (`AC-1`–`AC-7`) passing**, **33/33 automated backend/Excel/migration/static-asset tests passing**, and **0 Critical, 0 High, and 0 Medium defects**. All post-development gates (UI/UX Review `PASS` Cycle 1 and Planner Code Review `PASS` Cycle 2) and live Uvicorn HTTP smoke probes (`?v=13`) succeeded cleanly. The build is cleared for **Client Sprint Review / Demo**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration / Excel / Migration / Static Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `33 passed, 1 warning in 2.16s` (exit code `0`): `test_domain.py` (6), `test_excel_api.py` (5, incl. `test_cancelled_status_excel_template_import_and_export`), `test_projects_api.py` (9, incl. `test_cancelled_project_status_crud_meta_and_filtering`), `test_resources_api.py` (7), `test_migrations.py` (3), `test_static_assets.py` (3). |
| Live Uvicorn HTTP Smoke Probe (`127.0.0.1:8092`, `?v=13`) | `GET /`, `GET /api/meta`, `GET /static/styles/{shell,modules/projects,modules/gantt}.css?v=13`, `GET /static/js/app.js?v=13`, `GET /static/js/modules/{projects,gantt}/view.js` | `Pass` | All endpoints returned `HTTP 200` with `no-cache`; `/` confirmed `nav_projects=True`, `v13=True`, `cgi=True`; `/api/meta` confirmed `has_cancelled=True`. |
| UI/UX & Planner Post-Dev Reviews | `docs/modules/projects/CR-011-ui-review.md` & Planner Review Cycle 2 | `Pass` | UI/UX Review `PASS` (Cycle 1); Planner Code Review `PASS` (Cycle 2 after `renderFySelect` fix). |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Default landing page (`#/projects`), unrecognized hash fallback, `.nav-rail` ordering, active state & header title | `Pass` | `static/js/app.js` sets `DEFAULT_ROUTE = 'projects'`, `ROUTE_TITLES.projects = 'PMO PROJECTS'`, and `parseHashLocation()`/`syncRouteWithHash()` routes empty or unknown hashes to `#/projects` via `replaceState`. `static/index.html` orders `.nav-rail` as `Projects` (`#/projects`, `active`, `aria-current="page"`) → `Project Gantt Tracker` (`#/gantt`) → `Resources & Utilization` (`#/resources`). Live `GET /` returned `200` with `nav_projects=True`. |
| `AC-2` | Responsive equal-height card grid (`4`/`2`/`1` cols), RAG border accent, sorting (`name_asc`, `start_asc`, `updated_desc`), and Pagination (`12`/`24`/`48`, range readout, Prev/Next boundaries) | `Pass` | `static/styles/modules/projects.css` defines `.prj-grid` (`4` cols `>= 1200px`, `2` cols `<= 1199px`, `1` col `<= 575px`), equal-height `.prj-card` (`height: 100%`), and `4px` top RAG border (`.prj-rag-green`, `.prj-rag-amber`, `.prj-rag-red`) paired with `ragBadgeHtml()`. `static/js/modules/projects/view.js` defaults `sortBy = 'name_asc'`, `pageSize = 12`, `page = 1`, resets `page = 1` on sort/page-size/filter change, renders `{startNum} - {endNum} of {totalFiltered} Items`, and disables Prev/Next buttons at page boundaries (`state.page <= 1` / `state.page >= totalPages`). |
| `AC-3` | "Jump to Gantt" deep-focus navigation (including out-of-FY projects and conflicting Gantt filters), scroll-to-row, and temporary row highlight | `Pass` | Clicking `[data-jump-gantt]` calls `e.stopPropagation()` and `navCtx.navigate('gantt', { focus: projectId })` (`#/gantt?focus=<id>`). `static/js/modules/gantt/view.js` `applyDeepFocus()` clears all non-FY filters and grouping, fetches `fiscalYear: 'ALL'` to detect and switch to the target project's FY (with `'ALL'` fallback) if absent from current FY, scrolls `.gantt-project-row[data-project-id]` into center view (honoring `prefers-reduced-motion`), focuses `.project-title-btn`, applies `.gantt-row-highlight` (`2.4s` flash in `gantt.css`, removed at `2500ms`), and normalizes the URL back to `#/gantt`. |
| `AC-4` | Card drawer edit/delete, toolbar actions, pagination `N -> N-1` delete clamping, and live `admin` ↔ `viewer` RBAC enforcement | `Pass` | `projects/view.js` exposes `New Project`, `Import Excel`, and `Export Excel` (`Filtered` & `All`) for `admin`, opens `openProjectDrawer` in `'edit'` mode for `admin` and `'readonly'` for `viewer`, and clamps `if (state.page > totalPages) state.page = totalPages` in `renderWorkspace()` after `onDeleted: refreshAll` so deleting the last card on Page `N > 1` steps cleanly to Page `N - 1`. `onRoleChange()` immediately hides `New Project` and `Import Excel` for `viewer`, keeps `Export Excel` active, and updates card cues (`View / Edit` ↔ `View Details`). Backend `403` enforcement verified by `test_validation_and_role_enforcement` and `test_template_download_and_role_enforcement`. |
| `AC-5` | Full 8-filter toolbar, default `"All Fiscal Years"` on `#/projects`, accurate export counts & Reset, and `#/gantt` coexistence untouched | `Pass` | `projects/view.js` defaults `state.filters.fiscalYear = 'ALL'` (`All Fiscal Years`), wires Search (debounced + clear), FY, SBU, Technology, Charging, searchable Client Engagement, Status (incl. `"Cancelled"`), RAG Health, and Reset (`resetAllFilters()`), updating `#prj-export-filtered-count` and `#prj-export-all-count`. `gantt/view.js` retains default `state.currentFiscalYear` and keeps `#btn-new-project`, `#btn-import-excel`, and `#btn-export-trigger` untouched. |
| `AC-6` | Global `"Cancelled"` Project Status across backend, `/api/meta`, UI badges, Gantt bar tone, default visibility, filtering, and Excel template/import/export | `Pass` | `"Cancelled"` added to `PROJECT_STATUSES` (`domain.py`) and `StatusLiteral` (`schemas.py`); `excel_service.py` dynamically binds `Reference!$D$2:$D${len(PROJECT_STATUSES)+1}` for Projects and Phases dropdowns. `ui.js` maps `'Cancelled'` → `badge-cancelled` (dashed neutral badge in `shell.css`); `gantt/timeline.js` `actualBarTone()` excludes `'Cancelled'` from red overdue tone. Automated tests `test_cancelled_project_status_crud_meta_and_filtering` and `test_cancelled_status_excel_template_import_and_export` both passed, and live `GET /api/meta` returned `has_cancelled=True`. |
| `AC-7` | Distinct Empty Portfolio vs. Zero Filter Matches empty states and zero regressions across `CR-001`–`CR-010` | `Pass` | `projects/view.js` renders `No projects yet` (with `New Project` & `Import Excel` CTAs for `admin` only) when `totalCount === 0`, and `No projects match your filters` with working `Reset Filters` button when `totalCount > 0 && projects.length === 0` (hiding pagination in both). Full 33-test regression suite passed (`0` failures across Projects, Excel, Resources, Migrations, and Static Assets). |

## Edge Case & UI/UX Checks
- **Edge Cases / Permissions:** Verified pagination `N -> N-1` delete clamping, deep-focus FY & filter override with `CSS.escape`, `escapeHtml()` XSS escaping across all dynamic values, 2-line title clamp & optional field fallbacks, and live RBAC switching + server `403` enforcement.
- **UI/UX Compliance (`UI/UX Impact: Yes`):** Matches `docs/modules/projects/CR-011-design.md` and `docs/modules/projects/CR-011-ui-review.md` (`PASS`, Cycle 1).

## Defect Log
None.

## Non-Blocking Notes / Backlog Suggestions
- **QA-NB-001 (`Low`):** If an Admin has the Project Details / Edit drawer open and switches the global Role Switcher to `Viewer / Executive`, the open drawer remains visible until closed (backend still enforces `403 Forbidden`). Consider auto-closing or re-rendering open drawers in read-only mode on `onRoleChange` in a future polish CR.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
- **Action Required:** Present CR-011 to the Client for Sprint Review / Demo sign-off.


---

## Revision 2 QA Verification Addendum (`T-08` — `FR-6`, `AC-8`)

### Metadata
- **Source CR:** `docs/change-requests/CR-011.md` *(Revision 2 — `FR-6`, `AC-8`)*
- **Source Plan:** `docs/modules/projects/CR-011-plan.md` *(Revision 2 Addendum — `T-08`)*
- **Date:** `2026-12-24`
- **QA Cycle:** `1` *(Revision 2)*
- **Verdict:** `PASS`

### Executive Summary
**CR-011 Revision 2 (`T-08`)** passed independent QA verification on **Cycle 1** with **`AC-8` passing**, **37/37 automated tests passing**, live `?v=15` smoke probes returning `200 OK`, and **0 defects**. Cleared for **Client Sprint Review**.

### Automated Suite & Regression Check
| Suite / Check | Command / Probe | Result | Notes |
|---|---|---|---|
| Full Pytest Regression Suite | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `37 passed, 0 failed, 1 warning in 3.80s` (exit code `0`); zero regressions across `CR-001`–`CR-012`. |
| Live Uvicorn HTTP Smoke Probe (`127.0.0.1:8766`, `?v=15`) | `GET /`, `GET /static/styles/modules/projects.css?v=15`, `GET /static/js/modules/projects/view.js` | `Pass` | `200 OK` across all routes; verified `?v=15` on all 5 CSS files + `app.js`, `#prj-error-banner:empty`, and `.hidden` toggle. |
| Post-Dev Reviews | Planner Review & `docs/modules/projects/CR-011-ui-review.md` *(Rev 2 Addendum)* | `Pass` | Both returned `PASS` with `0` blocking defects. |

### Acceptance Criteria Traceability (Revision 2)
| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-8` | Hidden `#prj-error-banner` when empty (`0px` height / `0px` flex gap), top-alignment parity with `#/resources`, error alert + **Retry** recovery, and zero regressions | `Pass` | `static/js/modules/projects/view.js` renders `<div id="prj-error-banner" class="hidden"></div>` and toggles `errorEl.classList.toggle('hidden', !state.loadError)` in `renderWorkspace()`, backed by `#prj-error-banner:empty { display: none; }` in `static/styles/modules/projects.css`. `.prj-workspace` (`padding: 4px 12px 32px 4px; gap: 16px;`) now aligns `<header class="prj-header">` at the exact `4px` top offset of `.res-workspace` / `<header class="res-header">` on `#/resources`. On load error, `state.loadError` removes `.hidden` and renders `.ds-alert.ds-alert-banner.ds-alert-error` (`role="alert"`) with escaped message and `#prj-btn-retry`; clicking **Retry** calls `loadProjects()`, resets `state.loadError = ''`, empties `innerHTML`, and re-applies `.hidden`. `static/index.html` bumps all assets to `?v=15`. |

### Defect Log
None.

### Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
- **Action Required:** Present CR-011 Revision 2 to the Client for Sprint Review sign-off.
