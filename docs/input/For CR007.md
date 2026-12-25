Create a new Change Request (CR-007) in `docs/change-requests/CR-007.md` for the new **Resources** module (v1 — Actuals Only, Standalone) using Jira Tempo CSV worklog exports (sample file: `docs/input/Report_2026-11-30_2026-12-04.csv`).

### Business Need
PMO leadership needs visibility into actual team effort, weekly utilization against a standard 40-hour workweek, separation of project work vs. `Below The Line` (holidays, leaves, overhead), and automated compliance callouts whenever anyone logs hours directly against an `Epic` issue type. This is the first new block plugged into the modular `PMO Platform` architecture built in `CR-005` and `CR-006`.

### Confirmed Scope & Business Rules (v1)
1. **Actuals Only & Standalone Module**
   - Plug into the existing `app/modules/resources/`, `static/js/modules/resources/`, `static/styles/modules/resources.css`, `app/core/migrations/002_resources.sql`, `tests/resources/`, and `docs/modules/resources/` structure.
   - Register a new **Resources** route (`#/resources`) and icon in `.nav-rail` via the existing router in `static/js/app.js`.
   - Keep **Resources** standalone for v1 — do **not** link or map Jira records to Gantt `projects` yet.

2. **Jira Tempo CSV Import (Admin Only, `X-PMO-Role`)**
   - Parse only the needed columns (`Issue Key`, `Issue summary`, `Hours`, `Work date`, `Username`, `Full name`, `Period`, `Issue Type`, `Issue Status`, `Project Key`, `Project Name`, `Epic Link`, `Work Description`, `Reporter`, `Billable`, `Label 1`).
   - Safely tolerate unused/empty columns (the sample CSV has 69 columns, ~47 empty) and duplicate header names (e.g., two empty `Account` columns).
   - Provide safe re-upload / de-duplication handling for overlapping date ranges (highlight the preferred strategy as an Open Question if needed, e.g., replace records within the uploaded min–max `Work date` range vs. row-level dedupe).
   - Enforce `admin` role (`403` for `viewer`) on import/delete endpoints, reusing `app/core/auth.py` and `app/core/errors.py`.

3. **Standard Capacity & Utilization Calculation**
   - Standard capacity is **40 hours/week per person** (8 hrs/day).
   - Classify rows into:
     - **Project / Non-BTL Work:** all issue types except `Below The Line`.
     - **Below The Line / Overhead:** `Issue Type = "Below The Line"` (holidays, leaves, admin overhead).
   - **Project Utilization %** = `(Non-Below-The-Line Hours ÷ Capacity Hours) × 100`. `Below The Line` hours are **excluded** from Project Utilization % and shown separately.
   - Also show Total Logged Hours (Project + Below The Line) for full transparency.

4. **`Epic` Issue Type Clocking Exception Callout (Compliance Rule)**
   - **No one should log time directly on `Issue Type = "Epic"`** (case-insensitive check).
   - Do **not** block the CSV import when `Epic` entries exist — import them and **prominently call them out**:
     - Show a warning banner/alert badge and dedicated KPI count for `Epic` clocking exceptions (count of entries, affected people, total hours).
     - Provide a dedicated **Compliance Exceptions** view/filter listing Date, Person, Issue Key, Summary, Project, Hours, and Work Description so PMs can follow up in Jira.
     - *(Note: The sample CSV contains 4 real exceptions totaling 10.0 hrs on `PHAUTODEV-14760` — `D&AS Rituals` by `Vizconde, Jhimwell G`.)*

5. **Dashboard Views, Filters & Role Behavior**
   - **KPI Summary Cards:** Total Hours Logged, Active Resources, Project Utilization %, Below The Line Hours, `Epic` Exceptions (warning highlight when > 0).
   - **Utilization by Person:** sortable/searchable table (and/or visual utilization bar) showing Resource Name, Email/Username, Project Hours, Below The Line Hours, Total Hours, Capacity Hours, Project Util %, and Exception flag.
   - **Effort by Epic / Project:** breakdown grouped by `Epic Link` (with `(No Epic)` / `(Blank)` grouped cleanly) and `Project Key`.
   - **Filters:** Date range / Week / Fiscal Year (Oct 1 – Sep 30 aligned), Jira Project Key, Issue Type, Resource search, and toggle to show "Epic Exceptions Only".
   - **Role Enforcement:** `PMO Admin / Project Manager` can import/manage CSV data; `Viewer / Executive` has full read-only analytics access.

### Out of Scope
- Linking or mapping Jira `Epic Link` values to Gantt `projects` (planned for a future CR).
- Planned resource allocation / forecasting / headcount capacity planning.
- Direct live Jira API integration (CSV upload only in v1).
- Relying on the Jira `Billable` column for core calculations (230/275 rows are blank in the sample export).
- Changing any `CR-001`–`CR-006` features or business rules.

### Constraints & Deliverables
- Write deterministic Acceptance Criteria covering:
  - Importing the sample 275-row / 69-column CSV (with duplicate `Account` headers) cleanly with `1,335.0` total hours and `35` unique resources.
  - Correct separation of `Below The Line` (89 rows) from Project Utilization % (40 hrs/week/person baseline).
  - Accurate detection and callout of all 4 `Epic` worklog exceptions (`10.0` hrs on `PHAUTODEV-14760`).
  - Safe re-upload behavior without double-counting hours.
  - RBAC enforcement (`admin` vs. `viewer`), standalone `#/resources` route mounting/unmounting, and dynamic static-asset/migration checks.
