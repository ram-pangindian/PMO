# Implementation Plan: CR-012 - Cancelled Project Locking & Reopen, Status History, Remarks Controls & Projects Outlined Layout

## Metadata
- **Source CR:** `docs/change-requests/CR-012.md`
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Architecture & Contracts
1. **SQLite Migration (`app/core/migrations/003_project_status_history.sql`):**
   - `project_status_history (id, project_id FK ON DELETE CASCADE, from_status, to_status, changed_at)` + `idx_psh_project_id(project_id, changed_at)` + idempotent baseline backfill (`NULL -> p.status` at `p.created_at`).
2. **Backend (`app/modules/projects/`):**
   - `schemas.py`: `remarks` max length `<= 1000` chars.
   - `service.py`: `_insert_status_history`, log on create/update (only when status changes)/reopen/Excel import; `update_project` rejects `existing["status"] == "Cancelled"` with `409 PROJECT_CANCELLED_LOCKED`; `reopen_project` restores latest non-Cancelled `from_status` (`ORDER BY changed_at DESC, rowid DESC`, fallback `"In Progress"`), returns hydrated project + `statusHistory`; `get_project_status_history` returns newest-first history (`ADR-011`).
   - `excel_service.py`: reject `len(remarks) > 1000` (`422`), reject updating Cancelled project (`422`), log history on create/status-changing update.
   - `router.py`: `POST /api/projects/{project_id}/reopen` (`Depends(require_admin_role)`) and `GET /api/projects/{project_id}/status-history`.
3. **Frontend (`projects/api.js`, `projects/modals.js`, `projects/view.js`, `gantt/timeline.js`, `projects.css`, `gantt.css`, `index.html` `?v=14`):**
   - Muted `.prj-card.is-cancelled` and `.gantt-project-row.is-cancelled` / `.gantt-phases-group.is-cancelled`.
   - Drawer `Details | Status History` tabs (Edit & Read-Only; hidden on Create), Cancelled locked state + `Reopen Project` confirmation flow + `Delete Project` preserved, non-resizable scrollable Remarks (`maxlength="1000"` + live counter).
   - `#/projects` 3-part layout matching `#/resources`: Page Header (`Projects` + right-aligned actions), `Style — Outlined` floating-label filter bar (FY + multi-selects + Reset), and Search + right-aligned Sort row below filters (Gantt toolbar untouched).

## Task Breakdown
- **T-01:** UI/UX Spec (`docs/modules/projects/CR-012-design.md`).
- **T-02:** Migration `003_project_status_history.sql` + migration backfill test (`tests/test_migrations.py`).
- **T-03:** Backend schemas, service, Excel import & router endpoints (`schemas.py`, `service.py`, `excel_service.py`, `router.py`).
- **T-04:** Frontend API client & Project Drawer (`api.js`, `modals.js`, `projects.css`).
- **T-05:** Projects outlined layout & Cancelled card muting (`projects/view.js`, `projects.css`).
- **T-06:** Gantt Cancelled row/bar muting & `?v=14` (`gantt/timeline.js`, `gantt/view.js`, `gantt.css`, `index.html`).
- **T-07:** Automated backend/Excel/migration tests (`test_projects_api.py`, `test_excel_api.py`, `test_migrations.py`).
- **T-08:** Post-Build UI/UX & Planner Reviews + QA Verification.
