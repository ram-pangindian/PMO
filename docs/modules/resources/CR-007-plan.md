# CR-007 Implementation Plan: Resources Module (v1 — Actuals Only, Standalone)

- **Change Request:** `docs/change-requests/CR-007.md` (`Approved`)
- **UI/UX Spec:** `docs/modules/resources/CR-007-uiux.md`
- **Target Workspace:** `C:\Users\ramher.pangindian\Desktop\VibeCoding\PMO Platform`

---

## 1. Database Migration (`app/core/migrations/002_resources.sql`)
Tracked automatically once-only via `schema_migrations` in `app/core/database.py`:
- **`resource_import_batches`**
  - `id TEXT PRIMARY KEY` (UUID)
  - `file_name TEXT NOT NULL`
  - `uploaded_at TEXT NOT NULL` (ISO-8601 UTC)
  - `min_date TEXT NOT NULL` (`YYYY-MM-DD`)
  - `max_date TEXT NOT NULL` (`YYYY-MM-DD`)
  - `row_count INTEGER NOT NULL`
  - `total_hours REAL NOT NULL`
  - `replaced_rows INTEGER NOT NULL DEFAULT 0`
- **`resource_worklogs`**
  - `id TEXT PRIMARY KEY` (UUID)
  - `batch_id TEXT NOT NULL REFERENCES resource_import_batches(id) ON DELETE CASCADE`
  - `issue_key TEXT NOT NULL`
  - `issue_summary TEXT NOT NULL DEFAULT ''`
  - `hours REAL NOT NULL`
  - `work_date TEXT NOT NULL` (`YYYY-MM-DD`)
  - `work_datetime TEXT NOT NULL DEFAULT ''`
  - `username TEXT NOT NULL` (normalized lowercase email/username)
  - `full_name TEXT NOT NULL`
  - `period TEXT NOT NULL DEFAULT ''`
  - `issue_type TEXT NOT NULL`
  - `issue_status TEXT NOT NULL DEFAULT ''`
  - `project_key TEXT NOT NULL`
  - `project_name TEXT NOT NULL DEFAULT ''`
  - `epic_link TEXT NOT NULL DEFAULT ''`
  - `work_description TEXT NOT NULL DEFAULT ''`
  - `reporter TEXT NOT NULL DEFAULT ''`
  - `billable TEXT NOT NULL DEFAULT ''`
  - `label_1 TEXT NOT NULL DEFAULT ''`
  - `is_btl INTEGER NOT NULL DEFAULT 0` (`1` when `LOWER(issue_type) = 'below the line'`)
  - `is_epic_exception INTEGER NOT NULL DEFAULT 0` (`1` when `LOWER(issue_type) = 'epic'`)
- **Indexes:** `idx_rw_work_date`, `idx_rw_username`, `idx_rw_project_key`, `idx_rw_issue_type`, `idx_rw_batch_id`.

---

## 2. Backend Module (`app/modules/resources/`)
- `app/modules/resources/__init__.py`
- `app/modules/resources/csv_service.py`:
  - Uses `csv.reader` over `utf-8-sig`-decoded text (never `csv.DictReader`) and maps each normalized header name to its **first occurrence index** to safely ignore duplicate `Account` columns and 47+ empty columns.
  - Validates required headers (`Issue Key`, `Hours`, `Work date`, `Username`, `Full name`, `Issue Type`, `Project Key`), numeric `Hours > 0` (or `>= 0`), and valid `Work date` (`YYYY-MM-DD[ HH:MM[:SS]]`).
  - Parses rows into clean dicts with `is_btl` and `is_epic_exception` booleans.
- `app/modules/resources/service.py`:
  - `import_csv_worklogs(db_path, file_name, raw_bytes)`: validates & parses CSV; inside `db_transaction(db_path)`, deletes existing `resource_worklogs` where `work_date BETWEEN min_date AND max_date`, cleans up any empty orphaned batches if desired (or keeps batch audit log with live row count), inserts new `resource_import_batches` row + bulk-inserts `resource_worklogs`, and returns summary (`batchId`, `fileName`, `minDate`, `maxDate`, `importedRows`, `replacedRows`, `totalHours`, `uniqueResources`, `epicExceptionCount`, `epicExceptionHours`).
  - `count_weekdays(start_iso, end_iso)`: counts Mon–Fri days inclusively (`8.0` hrs/weekday).
  - `get_resources_dashboard(db_path, filters)`: applies optional `fiscalYear`, `startDate`, `endDate`, `projectKey`, `issueType`, `search`, `epicExceptionsOnly`; computes:
    - `activeDateRange` (`minDate`, `maxDate`, `weekdays`, `capacityHoursPerPerson`)
    - `kpis`: `totalHours`, `projectHours`, `btlHours`, `btlRowCount`, `projectRowCount`, `activeResources`, `totalCapacityHours`, `projectUtilizationPercent`, `epicExceptionCount`, `epicExceptionPeople`, `epicExceptionHours`
    - `byPerson`: per-resource breakdown (`username`, `fullName`, `projectHours`, `btlHours`, `totalHours`, `capacityHours`, `projectUtilizationPercent`, `utilizationBand` (`under` | `healthy` | `over`), `epicExceptionCount`, `epicExceptionHours`)
    - `byEpic`: grouped by `epic_link` (`(No Epic)` when blank) + `projectKey`, sorted by `totalHours` desc
    - `byProject`: grouped by `project_key` + `project_name`, sorted by `totalHours` desc
    - `exceptions`: detailed list of `is_epic_exception = 1` rows (`workDate`, `fullName`, `username`, `issueKey`, `issueSummary`, `projectKey`, `hours`, `workDescription`)
    - `filterOptions`: distinct `projectKeys`, `issueTypes`, `fiscalYears`, and `storedDateRange` (`minDate`, `maxDate`)
  - `list_import_batches(db_path)` (returns batch metadata + current active row count)
  - `delete_import_batch(db_path, batch_id)` (deletes batch & cascades its worklogs; `404` if not found)
  - `clear_all_worklogs(db_path)` (deletes all worklogs and batches)
- `app/modules/resources/router.py`:
  - `GET /api/resources/dashboard` (viewer & admin)
  - `POST /api/resources/import` (`Depends(require_admin)`)
  - `GET /api/resources/imports` (viewer & admin)
  - `DELETE /api/resources/imports/{batch_id}` (`Depends(require_admin)`)
  - `DELETE /api/resources/worklogs` (`Depends(require_admin)`)
- Register `resources_router` in `app/main.py`.

---

## 3. Frontend Module (`static/js/modules/resources/` & `static/styles/modules/resources.css`)
- `static/js/shared/icons.js`: add `users` / `resources`, `history` / `clock`, and `alertTriangle` SVG icons (domain-agnostic).
- `static/index.html`:
  - Add `<link rel="stylesheet" href="/static/styles/modules/resources.css?v=7" />` and bump existing asset query strings to `?v=7`.
  - Add `.nav-item` link for `#/resources` (`data-route="resources"`, `id="nav-resources-link"`, title `"Resources & Utilization"`) inside `.nav-rail`.
- `static/js/app.js`:
  - Import `resourcesView` from `./modules/resources/view.js` and register it in `routeRegistry` (and render its icon on `#nav-resources-link`).
- `static/js/modules/resources/api.js`:
  - `fetchResourcesDashboard(params)`, `importResourcesCsv(file)`, `fetchImportBatches()`, `deleteImportBatch(batchId)`, `clearAllWorklogs()` using `static/js/shared/api.js`.
- `static/js/modules/resources/modals.js`:
  - **Import Tempo CSV Modal:** drag-and-drop / file picker (`.csv` only), clear explanation of date-range replacement behavior, immediate toast + compliance alert summary on success.
  - **Import History Modal:** table of uploaded CSV batches (File Name, Uploaded At, Date Range, Rows, Total Hours, Delete Batch action) + Admin "Clear All Data" button with confirmation dialog.
- `static/js/modules/resources/view.js`:
  - Implements `{ id: 'resources', mount(container, ctx), unmount(), onRoleChange(role) }`.
  - Renders Resources toolbar (Import CSV & Import History buttons for Admin; Fiscal Year, Date Range picker, Project Key, Issue Type, Resource Search, Epic Exceptions Only toggle, Reset Filters).
  - Renders Compliance Warning Banner (when `epicExceptionCount > 0`), 5 KPI Summary Cards, and tabbed sub-views:
    1. **Utilization by Person** (sortable columns, visual threshold-colored progress bars `<70%` / `70–100%` / `>100%`, Epic exception badge)
    2. **Effort by Epic & Project** (grouped breakdown tables with share-of-effort bars)
    3. **Compliance Exceptions** (all `Epic` clocking rows ready for PM follow-up)
- `static/styles/modules/resources.css`:
  - Uses existing `tokens.css` variables exclusively; responsive breakpoints at `991px` and `575px`.

---

## 4. Verification & Testing Plan
1. Create `tests/resources/test_resources_api.py` covering:
   - AC-1: Importing `docs/input/Report_2026-11-30_2026-12-04.csv` (69 columns, duplicate `Account`, 275 rows, `1,335.0` hrs, `35` unique resources).
   - AC-2: BTL (`89` rows / `621.25` hrs) vs. Project (`186` rows / `713.75` hrs), `51.0%` team Project Utilization, `40.0` hrs/person capacity, and `<70%` / `70-100%` / `>100%` band classification.
   - AC-3: All `4` `Epic` exceptions (`10.0` hrs on `PHAUTODEV-14760` by `Vizconde, Jhimwell G`) detected and filterable.
   - AC-4: Re-uploading same CSV replaces rows without double-counting (`275` rows, `1,335.0` hrs); batch delete & clear all work cleanly.
   - AC-5: RBAC (`403` for `viewer` on import/delete/clear; `200` on dashboard/imports), invalid CSV rejection (`400`/`422`).
2. Run full `pytest tests -p no:cacheprovider -v` (automatically verifies `002_resources.sql` migration, zero cross-module imports, all new CSS/JS files in `test_static_assets.py`, and zero regressions in `CR-001`–`CR-006`).
3. Run live Uvicorn HTTP smoke probe verifying `/#/resources` assets (`resources.css?v=7`, `modules/resources/*.js`) and `/api/resources/dashboard`.
