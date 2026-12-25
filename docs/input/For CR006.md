Create a new Change Request (CR-006) in `docs/change-requests/CR-006.md` to complete the remaining medium-impact maintainability and scalability improvements identified in the PMO Platform adaptability audit, following `CR-005`.

### Business Need
`CR-005` decoupled the core backend and frontend module boundaries. Before adding new PMO blocks (such as `dashboard` and `resources`), we need to eliminate remaining route-collision risks, monolithic CSS/Excel files, manual static-asset test lists, and minor lifecycle polish gaps — while keeping all existing `CR-001`–`CR-005` features, visual design tokens, and `.xlsx` workbook schemas intact.

### Scope (In Scope)
1. **Explicit API route namespacing / collision prevention**
   - Review the unprefixed `projects` router (`app/modules/projects/router.py`), which currently owns `/api/meta`, `/api/engagements`, `/api/projects`, and `/api/excel/*`.
   - Establish a clear, collision-proof URL prefix convention for `projects` and future modules (for example, keeping shared/reference routes distinct from module-owned routes like `/api/projects/...`).
   - *Highlight as an Open Question for Client approval:* whether to keep legacy `/api/excel/*` aliases or perform a clean breaking update to `static/js/modules/projects/api.js` and `tests/`.

2. **Split `static/styles/shell.css` into global shell vs. module stylesheets**
   - Keep global app-shell, navigation rail, shared toolbar/button/badge/alert/modal-chrome styles in `static/styles/shell.css`.
   - Extract Gantt- and Projects-specific styles into modular stylesheets (e.g. `static/styles/modules/gantt.css`, `static/styles/modules/projects.css`) loaded cleanly with `?v=` cache-busting and valid `text/css` MIME types.
   - Maintain 100% visual parity with `CR-001`–`CR-005` (zero unintended layout, spacing, color, or responsive changes).

3. **Python package & automated static-asset test hygiene**
   - Add explicit `__init__.py` files under `app/core/`, `app/modules/`, and `app/modules/projects/` so package discovery is consistent across Python tooling.
   - Extract the hardcoded CSS/JS asset checks out of `tests/projects/test_projects_api.py` into a top-level `tests/test_static_assets.py` that dynamically globs `static/styles/**/*.css` and `static/js/**/*.js`, automatically verifying HTTP `200`, valid MIME types, and `Cache-Control: no-cache` whenever new blocks add files.

4. **Extract reusable Excel utilities into `app/core/excel.py`**
   - Pull domain-agnostic `.xlsx` helpers out of the 905-line `app/modules/projects/excel_service.py` into `app/core/excel.py` (e.g., header styling, header normalization/mapping, empty-row check, cell-to-str / ISO date / progress / boolean parsers, workbook-to-bytes helper).
   - Keep all Projects-specific sheet schemas, dropdown validations, business validation rules, and DB transaction logic inside `app/modules/projects/excel_service.py` with identical `.xlsx` template/import/export behavior.

5. **Minor CR-005 lifecycle polish**
   - Hide `#gantt-tooltip` inside `ganttView.unmount()` (`static/js/modules/gantt/view.js`) so hovering a bar while navigating away cannot leave a stale tooltip visible.
   - Guard `conn.execute("ROLLBACK")` with `if conn.in_transaction:` in `app/core/database.py:init_db()` so an error before `BEGIN` or after SQLite auto-rollback never masks the original exception.

### Out of Scope
- Adding any new user-facing PMO blocks/screens (`dashboard`, `resources`, etc.).
- Changing any `CR-001`–`CR-005` business rules, visual design tokens, or `.xlsx` column/sheet formats.
- Rewriting `static/js/app.js` routing beyond what is already delivered in `CR-005` (unless a minor fix is strictly needed).
- Introducing Node.js build tools or frontend bundlers.

### Constraints & Deliverables

- Write deterministic Acceptance Criteria covering:
  - Collision-proof API routing with updated client/test callers and intact RBAC (`admin` vs. `viewer`).
  - Split CSS stylesheets returning HTTP `200` with `text/css` MIME type, balanced braces, and zero visual regressions across desktop/mobile and modals.
  - Explicit `__init__.py` files present and `tests/test_static_assets.py` dynamically validating all CSS/JS files (plus asserting removed legacy files stay `404`).
  - `app/core/excel.py` contains zero `app.modules` imports (covered by the existing cross-module import guard test) and all `.xlsx` template/import/export tests pass identically.
  - `#gantt-tooltip` hidden on unmount and defensive `in_transaction` rollback guard in `init_db()`.
