Create a new Change Request (CR-005) in `docs/change-requests/CR-005.md` to prepare the PMO Platform architecture for adding new modular blocks (such as `dashboard` and `resources`) without cross-module coupling or regressions to existing Gantt/Projects functionality.

### Business Need
Following the `PMO Platform` folder restructure (`CR-004`), an adaptability audit found that several `projects`- and `gantt`-specific concerns are still coupled into `core/` and `shared/`, and there is no module view router or migration version tracking. Before building the next PMO block, we need to decouple the shared core from the `projects` and `gantt` modules while keeping all existing `CR-001`–`CR-004` features, UI/UX styling, API contracts, and user workflows 100% unchanged.

### Scope (In Scope)
1. **Extract shared backend error handling and role enforcement into `app/core/`**
   - Move `AppError` out of `app/modules/projects/service.py` into `app/core/errors.py`.
   - Move `require_admin_role` out of `app/modules/projects/router.py` into `app/core/auth.py`.
   - Update `app/main.py` and `app/modules/projects/` to import from `app/core/`.
   - Preserve exact HTTP status codes, JSON error payloads, and `X-PMO-Role` enforcement behavior (`403` for `viewer` on mutating/import endpoints).

2. **Add once-only SQL migration tracking**
   - Track applied SQL migration filenames in a `schema_migrations` table inside `app/core/database.py:init_db()` so future migrations (e.g. `002_<block>.sql` with `ALTER TABLE` or seed `INSERT` statements) execute exactly once.
   - Must work safely both on a fresh empty database and on an existing `data/pmo.db` created by `CR-001`–`CR-004` without re-running destructive operations or losing data.

3. **Break inverted frontend dependencies & split `projects` modals out of `shared/`**
   - Move shared formatting/badge utilities (`escapeHtml`, `statusBadgeClass`, `ragBadgeHtml`) from `static/js/modules/gantt/timeline.js` into `static/js/shared/ui.js` so `shared/` never imports from `modules/`.
   - Move project CRUD drawer, delete confirmation, and Excel import modal logic out of `static/js/shared/modals.js` into `static/js/modules/projects/modals.js`.

4. **Split the frontend API client into generic vs. `projects`-specific modules**
   - Keep `static/js/shared/api.js` strictly domain-agnostic (`getRole`, `setRole`, shared response/error handling, `apiFetch`, `downloadBlob`).
   - Move project, engagement, meta, and Excel API calls into `static/js/modules/projects/api.js`.

5. **Introduce a lightweight frontend view router & module shell**
   - Update `static/index.html` and `static/js/app.js` so the app shell hosts a `#main-content` mount point and maps `.nav-rail` links to module views implementing a consistent lifecycle (`mount(container, ctx)` / `unmount()`).
   - Move the Gantt/Projects workspace markup, toolbar, filters, and state orchestration cleanly into the mounted view module while preserving identical rendering, keyboard/Escape handling, mobile nav behavior, Role switcher behavior, and `?v=` cache-busting / MIME safety (`CR-004`).

### Out of Scope (Deferred to a future CR — do NOT include)
- Adding API route prefixes or reorganizing `/api/meta`, `/api/engagements`, `/api/projects`, or `/api/excel/*` endpoints.
- Splitting `static/styles/shell.css` into per-module CSS files.
- Adding missing `__init__.py` files or converting static asset tests in `tests/projects/test_projects_api.py` to glob-based discovery.
- Refactoring or splitting `app/modules/projects/excel_service.py` (including moving its shared Excel helpers to `app/core/`).
- Adding any new user-facing PMO blocks/screens (`dashboard`, `resources`, etc.) — only the pluggable seam is in scope.
- Changing any `CR-001`–`CR-004` business rules, visual design tokens, or `.xlsx` workbook schemas.

### Constraints & Deliverables

- Write deterministic Acceptance Criteria covering:
  - Zero cross-module imports from `app/core/` -> `app/modules/` or `static/js/shared/` -> `static/js/modules/`.
  - `schema_migrations` idempotency on fresh DB and existing DB restarts.
  - Existing API contracts, RBAC (`admin` vs. `viewer`), and Gantt/modal/Excel UX unchanged.
  - Router mount/unmount readiness for registering a second nav route without modifying core shell logic.
  - All automated tests passing plus HTTP `200` / valid CSS & JS MIME types for all newly created/moved static ES modules (updating cache-busting query versions as needed).