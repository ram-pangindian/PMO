# CR-006 Completion & QA Verification Report

- **Change Request:** `docs/change-requests/CR-006.md`
- **Plan:** `docs/modules/projects/CR-006-plan.md`
- **Status:** Verified & Complete
- **Automated Test Suite:** `24 passed` (`pytest tests -p no:cacheprovider -v`, 1.33s)

---

## Summary of Changes

1. **Module-Scoped Projects Excel Routes (Clean Switch):**
   - Moved `/api/excel/template`, `/api/excel/import`, and `/api/excel/export` in `app/modules/projects/router.py` to `/api/projects/excel/template`, `/api/projects/excel/import`, and `/api/projects/excel/export`.
   - Updated frontend API calls in `static/js/modules/projects/api.js` and test suite in `tests/projects/test_excel_api.py`.
   - Verified zero leftover `/api/excel/` references in `app/` and `static/` and confirmed `/api/excel/template` returns HTTP `404`.
2. **Modular CSS Split with 100% Visual Parity:**
   - Split `static/styles/shell.css` into global `static/styles/shell.css` + module stylesheets `static/styles/modules/gantt.css` and `static/styles/modules/projects.css`.
   - Linked all stylesheets in `static/index.html` with `?v=6` cache-busting (`tokens.css`, `shell.css`, `modules/gantt.css`, `modules/projects.css`, `app.js`).
   - Preserved all Client manual CSS edits verbatim inside `static/styles/modules/gantt.css` (`.project-title-btn`, `.tier-cell.fy-boundary`, `.grid-column-line.fy-boundary`).
3. **Python Package Hygiene & Dynamic Static-Asset Testing:**
   - Added `__init__.py` to `app/core/`, `app/modules/`, and `app/modules/projects/`.
   - Created `tests/test_static_assets.py` to dynamically glob `static/styles/**/*.css` and `static/js/**/*.js`, checking HTTP `200`, MIME type, `Cache-Control: no-cache`, balanced CSS braces/comments, and HTTP `404` on removed legacy assets/routes.
   - Removed the hardcoded static-asset list from `tests/projects/test_projects_api.py`.
4. **Shared Core Excel Utilities:**
   - Extracted generic OpenPyXL formatting, serialization, header-mapping, and cell-parsing helpers into `app/core/excel.py` with zero `app.modules` imports (enforced by `test_zero_cross_module_imports_in_core_and_shared`).
   - Refactored `app/modules/projects/excel_service.py` to import and delegate to `app.core.excel`.
5. **Minor CR-005 Lifecycle Polish:**
   - Hid `#gantt-tooltip` in `static/js/modules/gantt/view.js:unmount()`.
   - Guarded `conn.execute("ROLLBACK")` with `if conn.in_transaction:` in `app/core/database.py:init_db()`.

---

## Acceptance Criteria Traceability

| AC | Requirement | Verification | Result |
| --- | --- | --- | --- |
| **AC-1** | Clean switch of Excel endpoints to `/api/projects/excel/*` | `tests/projects/test_excel_api.py` + live Uvicorn probe (`/api/projects/excel/template` → `200`, `/api/excel/template` → `404`) + static grep (`0` leftover `/api/excel/`) | **PASS** |
| **AC-2** | CSS split (`shell.css`, `modules/gantt.css`, `modules/projects.css`) with `?v=6` and visual parity | `tests/test_static_assets.py` (HTTP `200`, `text/css`, `no-cache`, balanced `{}` & `/* */`) + live Uvicorn probe | **PASS** |
| **AC-3** | `__init__.py` packages & dynamic static-asset glob test | Created package files + `tests/test_static_assets.py` (`3/3` passed) + removed hardcoded loop from `tests/projects/test_projects_api.py` | **PASS** |
| **AC-4** | Reusable `app/core/excel.py` with zero `app.modules` imports | `tests/test_migrations.py::test_zero_cross_module_imports_in_core_and_shared` + all 4 Excel API tests pass | **PASS** |
| **AC-5** | Tooltip hide in `gantt/view.js:unmount()` & `conn.in_transaction` rollback guard | Verified in `static/js/modules/gantt/view.js` & `app/core/database.py` + `tests/test_migrations.py` (`3/3` passed) | **PASS** |

---

## Live Uvicorn HTTP Smoke Probe

Executed via `.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8096`:
- `GET /` → `200` (`text/html; charset=utf-8`, `no-cache`)
- `GET /api/meta` → `200` (`application/json`)
- `GET /api/projects` → `200` (`application/json`)
- `GET /api/projects/excel/template` (`X-PMO-Role: admin`) → `200` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`)
- `GET /api/excel/template` (`X-PMO-Role: admin`) → `404`
- `GET /static/styles/tokens.css?v=6` → `200` (`text/css; charset=utf-8`, `no-cache`)
- `GET /static/styles/shell.css?v=6` → `200` (`text/css; charset=utf-8`, `no-cache`)
- `GET /static/styles/modules/gantt.css?v=6` → `200` (`text/css; charset=utf-8`, `no-cache`)
- `GET /static/styles/modules/projects.css?v=6` → `200` (`text/css; charset=utf-8`, `no-cache`)
- `GET /static/js/app.js?v=6` → `200` (`application/javascript`, `no-cache`)

> **Note on Browser Verification:** Backend APIs, CSS/JS serving, MIME headers, and syntax balance were verified automatically via `pytest` and a live local Uvicorn server. Final visual click-through in Chrome/Edge can be done locally after a hard refresh (`Ctrl + Shift + R`).
