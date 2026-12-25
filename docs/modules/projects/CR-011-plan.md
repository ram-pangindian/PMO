# Implementation Plan: CR-011 - Projects Module (Card Catalog), Default Landing Page & "Cancelled" Project Status

## Metadata
- **Source CR:** `docs/change-requests/CR-011.md`
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Summary & Scope Boundaries
- **Objective:** Introduce a dedicated **Projects** card-catalog module (`#/projects`) as the platform's default landing page (first item in `.nav-rail`) with full filtering, sorting, pagination, RAG health border accents, existing Project drawer / Excel import-export reuse, and **"Jump to Gantt"** deep-focus navigation into `#/gantt`; and add **`"Cancelled"`** as a supported Project Status across backend, frontend, and Excel template/import/export.
- **Out of Scope:** Removing toolbar actions from `#/gantt`, bulk card actions, saved filter presets, archiving `"Cancelled"` projects, or changing `#/resources`.

## Architecture & Contracts
1. **Backend (`app/modules/projects/domain.py`, `schemas.py`):** Add `"Cancelled"` to `PROJECT_STATUSES` and `StatusLiteral` (propagating automatically to `/api/meta`, `service.py` filtering, and `excel_service.py` template/validation).
2. **Router (`static/js/app.js`, `static/index.html`, `icons.js`, `ui.js`, `shell.css`):**
   - `DEFAULT_ROUTE = 'projects'`, `.nav-rail` order: `Projects` → `Project Gantt Tracker` → `Resources & Utilization`, `ROUTE_TITLES.projects = 'PMO PROJECTS'`.
   - Extend hash router to parse `#/<route>?<query>` and pass `ctx.params` + `ctx.navigate(route, params)` (`ADR-010`).
   - Add `Icons.projects`, `badge-cancelled` in `ui.js`/`shell.css`, bump `?v=12` → `?v=13`.
3. **Projects View (`static/js/modules/projects/view.js`, `projects.css`):**
   - Reuses `projectsApi` and `modals.js`; defaults FY to `'ALL'`, Sort to `'name_asc'`, Page Size to `12`, Page to `1` (clamping `page <= totalPages` on delete).
   - Responsive equal-height card grid (`4`/`2`/`1` columns) with RAG border accent, card click → drawer, and **"Jump to Gantt"** → `ctx.navigate('gantt', { focus: p.id })`.
4. **Gantt Deep-Focus (`static/js/modules/gantt/view.js`, `timeline.js`, `gantt.css`):**
   - When mounted with `ctx.params?.focus`, clears conflicting non-FY filters/grouping, adjusts FY if target project is outside current FY, scrolls `.gantt-project-row[data-project-id="<id>"]` into center view, applies temporary `.gantt-row-highlight` (~2.5s), and normalizes URL to `#/gantt`.
   - In `timeline.js` `actualBarTone()`, treat `"Cancelled"` like `"Completed"` (do not flag red as overdue).

## Task Breakdown
- **T-01:** UI/UX Design Spec (`docs/modules/projects/CR-011-design.md`).
- **T-02:** Backend `"Cancelled"` status (`domain.py`, `schemas.py`).
- **T-03:** App Shell routing, nav rail, icons, `.badge-cancelled`, `?v=13` (`app.js`, `index.html`, `icons.js`, `ui.js`, `shell.css`).
- **T-04:** Projects card catalog view & styles (`static/js/modules/projects/view.js`, `static/styles/modules/projects.css`).
- **T-05:** Gantt deep-focus handling & cancelled bar tone (`gantt/view.js`, `gantt/timeline.js`, `gantt.css`).
- **T-06:** Automated backend/Excel tests for `"Cancelled"` (`test_projects_api.py`, `test_excel_api.py`).
- **T-07:** Post-Build UI/UX & Planner Reviews + QA Verification.


---

## Revision 2 Addendum: Hidden Error Banner & Header Top-Alignment Parity (`FR-6`, `AC-8`)

### Metadata
- **Source CR:** `docs/change-requests/CR-011.md` (`Revision: 2`, `Status: Approved`)
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`

### Task Breakdown

#### T-08: Hide `#prj-error-banner` When Empty & Bump Cache-Busting (`?v=15`)
- **Owner:** `Developer`
- **Covers ACs:** `AC-8`
- **Target Files:** `static/js/modules/projects/view.js`, `static/styles/modules/projects.css`, `static/index.html`
- **Objective:**
  1. `static/js/modules/projects/view.js`: Add `.hidden` to `<div id="prj-error-banner" class="hidden"></div>` and toggle `errorEl.classList.toggle('hidden', !state.loadError)` in `renderWorkspace()`.
  2. `static/styles/modules/projects.css`: Add `#prj-error-banner:empty { display: none; }` below `.prj-workspace > *`.
  3. `static/index.html`: Bump static asset query strings from `?v=14` to `?v=15`.
- **Verification:** `pytest tests -p no:cacheprovider -v` + live Uvicorn `?v=15` smoke probe + Post-Dev Planner/UIUX/QA verification.
