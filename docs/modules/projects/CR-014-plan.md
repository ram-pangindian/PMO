# Implementation Plan: CR-014 - Global Header CGI SVG Logo, Projects ↔ Gantt Filter Sync, Charging Type Label Fix & "Jump to Gantt" Focused Project Filter

## Metadata
- **Source CR:** `docs/change-requests/CR-014.md`
- **Date:** `2026-12-25`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Summary & Scope Boundaries
- **Objective:** Replace the global header `"CGI"` text with the clickable `CGI_logo_color_rgb.svg` home link (`#/projects`), fix `"Charging"` → `"Charging Type"` on `#/projects`, synchronize Search and all 7 shared portfolio filters bidirectionally in-memory between `#/projects` and `#/gantt` (defaulting both to Current Fiscal Year while keeping `#/resources` independent), and upgrade `"Jump to Gantt"` into a non-destructive Gantt-only single-project focus overlay with a removable filter chip, auto-expanded lifecycle phases, temporary FY timeline adjustment, and accurate filtered Excel export.
- **Out of Scope:** Persisting synced filters across reloads (`localStorage`/`sessionStorage`), syncing with `#/resources`, syncing view-specific controls (`Sort by`/pagination, `Group by`/`Zoom`), multi-project focus chips, or building a new Home/Dashboard page.

## Architecture & Contracts
1. **Backend (`app/modules/projects/router.py`, `service.py`):**
   - Add optional `projectId: Optional[str] = Query(default=None)` to `GET /api/projects/excel/export` and `project_id: Optional[str] = None` to `list_projects()`, exporting strictly that 1 focused project when `scope != "all"` and `projectId` is provided.
2. **In-Memory Shared Portfolio Filter Store (`static/js/modules/projects/filterStore.js`, `ADR-013`):**
   - Domain-scoped store keeping `static/js/shared/` 100% domain-agnostic; holds the 8 synced criteria (`search`, `fiscalYear`, `sbu`, `technology`, `chargingType`, `clientEngagementId`, `status`, `ragHealth`), `initialized` flag (defaulting `fiscalYear` to `currentFiscalYear`), and monotonic `version` counter (`initSharedFilters`, `getSharedFilters`, `setSharedFilter`, `resetSharedFilters`, `isSharedFiltersDefault`, `getFilterVersion`).
3. **Projects API & View (`static/js/modules/projects/api.js`, `view.js`):**
   - Add `projectsApi.getProject(id)` and optional `options.projectId` in `projectsApi.exportExcel`.
   - Rename `"Charging"` → `"Charging Type"`, bind filters/search/Reset to `filterStore`, default FY to `currentFiscalYear`, and reset `state.page = 1` when `filterStore` version changed externally.
4. **Gantt View (`static/js/modules/gantt/view.js`, `gantt.css`):**
   - Bind filters/search/Reset to `filterStore`.
   - On `?focus=<id>`, fetch project via `projectsApi.getProject(focusId)` into a Gantt-only `focusedProject` overlay without mutating `filterStore`, auto-expand `expandedProjects.add(proj.id)`, compute temporary `effectiveFiscalYear` for `renderGantt` if out-of-FY, render removable `.gantt-active-chips-row` (`Active filter: [Project: <Code> — <Name> ×]`), clear focus on chip dismiss / filter change / Reset, handle invalid ID gracefully with warning toast, and pass `projectId` on `"Export Filtered View"` (`1 matching project(s)`).
5. **Global Header (`static/index.html`, `static/styles/shell.css`):**
   - Replace `"CGI"` text with `<a href="#/projects" class="brand-mark" aria-label="CGI PMO Platform — Home"><img src="/static/assets/CGI_logo_color_rgb.svg" alt="" class="brand-logo" /></a>`, bump `?v=18` → `?v=19`.

## Task Breakdown
- **T-01:** UI/UX Design Spec (`docs/modules/projects/CR-014-design.md`).
- **T-02:** Backend focused-project export support (`service.py`, `router.py`).
- **T-03:** In-memory shared portfolio filter store & API client updates (`filterStore.js`, `api.js`).
- **T-04:** Global header CGI SVG logo, home link & `?v=19` cache bust (`index.html`, `shell.css`).
- **T-05:** Projects view `"Charging Type"` label fix & shared filter binding (`projects/view.js`).
- **T-06:** Gantt view shared filter binding, non-destructive focus overlay, active chip bar & focused export (`gantt/view.js`, `gantt.css`).
- **T-07:** Automated backend & static asset tests (`test_excel_api.py`, `test_projects_api.py`).
- **T-08:** Post-Build Planner & UI/UX Reviews + QA Verification.
