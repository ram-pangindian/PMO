# Implementation Plan: CR-006 - API Route Namespacing, Modular Stylesheets, Reusable Excel Core & Platform Hygiene

## Metadata
- **Source CR:** `docs/change-requests/CR-006.md`
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `No`

## Execution Plan
1. **Backend Core & API Namespacing (`FR-1`, `FR-3`, `FR-4`, `FR-5`):**
   - Add `__init__.py` under `app/core/`, `app/modules/`, `app/modules/projects/`.
   - Extract domain-agnostic `.xlsx` utilities (`style_header_row`, `workbook_to_bytes`, `cell_to_str`, `cell_to_iso_date`, `cell_to_progress`, `cell_to_bool`, `normalize_header`, `map_headers`, `is_row_empty`) from `app/modules/projects/excel_service.py` into `app/core/excel.py`.
   - Move Excel routes in `app/modules/projects/router.py` from `/api/excel/*` to `/api/projects/excel/*`.
   - Guard `conn.execute("ROLLBACK")` with `if conn.in_transaction:` in `app/core/database.py:init_db()`.
2. **Modular CSS Split & Frontend Updates (`FR-1`, `FR-2`, `FR-5`):**
   - Split `static/styles/shell.css` cleanly into:
     - `static/styles/shell.css` (App Shell, Header, Nav Rail, Toolbar, Buttons, Popovers, Badges, Alerts, Modal Chrome, `Style — Outlined` Form Controls, Date Range Calendar, Global Responsive).
     - `static/styles/modules/gantt.css` (Gantt Timeline, Dual Bars, Milestones, Legend, Empty/Loading States, Tooltip, Gantt Responsive — preserving all 3 Client manual CSS edits verbatim).
     - `static/styles/modules/projects.css` (Lifecycle Phase 3-track Grid, Milestones Editor, Read-Only Definition Pairs, Data Table, Excel Import Modal, Projects Responsive).
   - Update `static/index.html` to link `tokens.css?v=6`, `shell.css?v=6`, `modules/gantt.css?v=6`, `modules/projects.css?v=6`, and `app.js?v=6`.
   - Update `static/js/modules/projects/api.js` to call `/api/projects/excel/*`.
   - Hide `#gantt-tooltip` in `static/js/modules/gantt/view.js:unmount()`.
3. **Dynamic Static-Asset Tests & Verification (`FR-3`, `AC-1`–`AC-5`):**
   - Create `tests/test_static_assets.py` dynamically globbing `static/styles/**/*.css` and `static/js/**/*.js`, checking HTTP `200`, MIME types, `Cache-Control: no-cache`, balanced CSS braces/comments, and `404` for removed legacy files.
   - Update `tests/projects/test_excel_api.py` to `/api/projects/excel/*` and simplify `tests/projects/test_projects_api.py`.
   - Run full `pytest` suite + live Uvicorn HTTP smoke probe and save `docs/modules/projects/CR-006-report.md`.
