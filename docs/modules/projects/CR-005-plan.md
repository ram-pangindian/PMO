# Implementation Plan: CR-005 - Modular Platform Architecture Decoupling, Migration Tracking & Frontend View Router

## Metadata
- **Source CR:** `docs/change-requests/CR-005.md`
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `No`

## Architecture Summary
1. **Backend Core Decoupling (`FR-1`, `FR-2`):**
   - Create `app/core/errors.py` (`AppError`) and `app/core/auth.py` (`require_admin_role`).
   - Update `app/main.py`, `app/modules/projects/service.py`, `app/modules/projects/excel_service.py`, and `app/modules/projects/router.py` to import from `app/core/`.
   - Add `schema_migrations (filename TEXT PRIMARY KEY, applied_at TEXT NOT NULL)` tracking inside `app/core/database.py:init_db(db_path=None, migrations_dir=None)` so each SQL migration runs once atomically and rolls back cleanly on failure.
2. **Frontend Layer Decoupling (`FR-3`, `FR-4`):**
   - Create `static/js/shared/ui.js` (`escapeHtml`, `statusBadgeClass`, `ragBadgeHtml`) and update `alerts.js`, `dateRange.js`, and `modules/gantt/timeline.js` to import from `shared/ui.js` (zero `shared/` → `modules/` imports).
   - Keep `static/js/shared/api.js` strictly domain-agnostic (`getRole`, `setRole`, `apiFetch`, `downloadBlob`, `handleResponse`) and move project/engagement/meta/Excel API calls to `static/js/modules/projects/api.js`.
   - Move Project CRUD drawer, Read-Only drawer, Delete/Tech-Switch confirmations, and Excel Import modal from `static/js/shared/modals.js` into `static/js/modules/projects/modals.js` (removing the old `static/js/shared/modals.js`).
3. **Hash-Based View Router & Module Shell (`FR-5`):**
   - Strip Gantt-specific markup from `static/index.html` `#main-content` (keep App Shell header, role switcher, `.nav-rail` with `href="#/gantt"`, empty `#main-content`, tooltip/toast/modal portals, `?v=5` cache-busting).
   - Create `static/js/modules/gantt/view.js` exporting `{ id: 'gantt', mount(container, ctx), unmount(), onRoleChange(role) }`.
   - Refactor `static/js/app.js` into a thin shell + hash router mapping `#/gantt` (default & fallback for `/` or unknown hashes) to registered module views, managing Global Header Role Switcher, mobile nav drawer, and `unmount()` cleanup on route changes.
4. **Verification (`AC-1`–`AC-5`):**
   - Add `tests/test_migrations.py` verifying `schema_migrations` idempotency on fresh and pre-existing DBs, once-only execution of non-idempotent `002_*.sql` migrations, rollback on broken SQL, and zero cross-module imports (`app/core/` → `app/modules/`, `static/js/shared/` → `static/js/modules/`).
   - Update `tests/projects/test_projects_api.py` static asset checks to cover all newly created/moved ES modules with HTTP `200`, valid MIME types, and `no-cache` headers.
