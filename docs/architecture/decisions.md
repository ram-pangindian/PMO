# Architecture Decision Records (ADR Log)

*(Append-only log maintained by the Planner Agent. Do not delete prior entries.)*

---

## ADR-001: TypeScript Monorepo (`client/`, `server/`, `shared/`)
- **Date:** `2026-12-22`
- **Source CR:** `CR-001`
- **Status:** `Accepted`
- **Decision:** Structure the application as an npm workspace monorepo with `client/` (React 18 + TypeScript + Vite), `server/` (Node.js + Express + TypeScript), and `shared/` (domain types, enums, Fiscal Year calendar utilities, lifecycle templates, and Zod schemas).
- **Rationale:** Sharing validation schemas, enum definitions, and Oct 1 – Sep 30 fiscal calendar logic across frontend and backend prevents rule drift and keeps unit testing fast and deterministic.
- **Trade-offs / Alternatives:** Rejected Next.js full-stack to avoid framework coupling and keep REST API boundaries simple for future PMO platform integration.

## ADR-002: SQLite Persistence via Prisma ORM
- **Date:** `2026-12-22`
- **Source CR:** `CR-001`
- **Status:** `Accepted`
- **Decision:** Use SQLite managed via Prisma ORM (`@prisma/client`) for relational storage of Projects, Lifecycle Phases, Milestones, and Client Engagements.
- **Rationale:** Provides relational integrity (`onDelete: Cascade`, unique constraints), reproducible migrations, prebuilt Windows binaries (no native C++ compiler dependency), and atomic `prisma.$transaction` rollback required for all-or-nothing Excel imports (`FR-10`).
- **Trade-offs / Alternatives:** Rejected JSON file storage (no atomic transactions) and `better-sqlite3` directly (native compilation risk on Windows). Can migrate Prisma datasource to PostgreSQL/SQL Server in a future platform CR with minimal code change.

## ADR-003: Purpose-Built React Gantt Timeline Component
- **Date:** `2026-12-22`
- **Source CR:** `CR-001`
- **Status:** `Accepted`
- **Decision:** Build a custom React `GanttTimeline` component using CSS Grid/Flexbox and shared `ganttScale.ts` UTC date math rather than embedding a third-party Gantt library.
- **Rationale:** `CR-001` explicitly excludes drag-and-drop rescheduling and task dependencies, while requiring custom Oct 1 – Sep 30 Fiscal Year (`FYXX`, `Q1`–`Q4`) headers, Planned vs. Actual dual bars, Milestone markers, grouping, and strict adherence to `Roles/UIUX/` design tokens.
- **Trade-offs / Alternatives:** Rejected commercial libraries (DHTMLX, Bryntum) due to licensing and open-source widgets (Frappe Gantt) due to rigid styling and poor FY/dual-bar support.

## ADR-004: `exceljs` for `.xlsx` Template, Import, and Export
- **Date:** `2026-12-22`
- **Source CR:** `CR-001`
- **Status:** `Accepted`
- **Decision:** Use `exceljs` on the backend for generating the 4-sheet `.xlsx` template (with `Reference` sheet dropdown validations), parsing uploaded `.xlsx` workbooks, and exporting filtered/full `.xlsx` workbooks.
- **Rationale:** Actively maintained MIT-licensed library with native support for multi-sheet workbooks, data validations, and buffer streaming.
- **Trade-offs / Alternatives:** Rejected SheetJS `xlsx` npm package due to unmaintained registry versions and missing validation/styling features in the free tier.

## ADR-005: Header-Based Role Context (`X-PMO-Role`) Pending Platform SSO
- **Date:** `2026-12-22`
- **Source CR:** `CR-001`
- **Status:** `Accepted`
- **Decision:** Enforce `PMO Admin / Project Manager` vs. `Viewer / Executive` permissions via an `X-PMO-Role` request header checked by middleware (`403 Forbidden` on write/import endpoints for `viewer`), paired with a UI role-mode switcher in the App Shell header.
- **Rationale:** Authentication/SSO is explicitly out of scope for `CR-001`, yet `AC-10` requires genuine read-only enforcement. Middleware enforcement ensures easy drop-in replacement when the PMO platform SSO CR introduces JWT/session claims.
- **Trade-offs / Alternatives:** Rejected frontend-only button hiding because it leaves write APIs unprotected.

## ADR-006: Pivot to Python 3.10 + FastAPI + SQLite + openpyxl + Vanilla ES Modules Frontend
- **Date:** `2026-12-22`
- **Source CR:** `CR-001`
- **Status:** `Accepted` *(Supersedes `ADR-001`, `ADR-002`, `ADR-004`)*
- **Decision:** Implement the backend in **Python 3.10** (isolated inside `.venv`) using **FastAPI + Uvicorn**, **SQLite (`sqlite3`)** with explicit atomic transactions, and **`openpyxl`** for 4-sheet `.xlsx` template/import/export. Serve the frontend directly from FastAPI (`static/`) using **Vanilla ES Modules + CSS Custom Properties** implementing `designs/CR-001-design.md` with zero Node.js build tooling required.
- **Rationale:** Node.js / npm is not installed on the target workstation, whereas Python 3.10.6 is available natively. The Client approved pivoting to Python so the entire application and automated `pytest` test suite can build, run, and be verified locally without external runtime installation. All REST API contracts, 4-sheet `.xlsx` workbook schemas, Fiscal Year rules, and UI/UX specs remain 100% identical.
- **Trade-offs / Alternatives:** Rejected requiring local Node.js installation or leaving code untested. Frontend uses crisp inline Fluent-style SVGs and pure CSS custom properties matching `Roles/UIUX/` tokens.

## ADR-007: Server-Enforced Half-Up Simple Average `% Progress` Roll-Up
- **Date:** `2026-12-23`
- **Source CR:** `CR-002`
- **Status:** `Accepted`
- **Decision:** Compute `Project.progressPercent` automatically on the server (in `create_project`, `update_project`, and `import_workbook`) and mirror live in the Project modal as the simple arithmetic average of all lifecycle phases rounded **half-up** (`math.floor(avg + 0.5)` in Python, `Math.round(avg)` in JavaScript), defaulting to `0` when a project has `0` phases.
- **Rationale:** Prevents project-level `% Progress` from drifting out of sync with lifecycle phases across UI edits and Excel imports, while guaranteeing exact integer parity between Python and JavaScript on `.5` midpoints (avoiding Python's built-in `round()` banker's rounding discrepancy).
- **Trade-offs / Alternatives:** Rejected trusting client-submitted `progressPercent` (drift risk) and rejected duration-weighted averages (explicitly out of scope for `CR-002`).

## ADR-008: Additive Generic Compliance KPI Contract & Canonical `(No Epic)` Filter Sentinel (CR-008)
- **Date:** `2026-12-24`
- **Decision:** Add `complianceIssueCount`, `complianceIssueHours`, and `complianceIssuePeople` to `GET /api/resources/dashboard` `kpis` alongside existing `epicException*` keys, and support `epicLink="(No Epic)"` mapped to SQL `TRIM(COALESCE(epic_link, '')) = ''`.
- **Rationale:** Future-proofs the Resources **Compliance Issues** KPI card for additional compliance rules without breaking `CR-007` tests or API consumers, while keeping unassigned Epic drill-down unified under a single `epicLink` query parameter.

## ADR-009: Time-Filter-Only Period Capacity & Distinct Logged-Day Capacity Contract (CR-009)
- **Date:** `2026-12-24`
- **Source CR:** `CR-009`
- **Status:** `Accepted`
- **Decision:** Split `get_resources_dashboard` SQL predicates into a time-filter-only scope (`fiscalYear`, `startDate`, `endDate`) for period capacity bounds (`MIN(work_date)`, `MAX(work_date)`) and per-person distinct logged days (`COUNT(DISTINCT work_date)` grouped by `username`), while extending each `byPerson` record additively with `loggedDays` and `loggedCapacityHours` and keeping `capacityHours` and `projectUtilizationPercent` unchanged.
- **Rationale:** Prevents non-date filters (`search`, `epicLink`, `projectKey`, `issueType`) from shrinking period capacity or distorting `Project Utilization %`, guarantees accurate same-day deduplication in SQL, and preserves 100% backward compatibility for existing API consumers and `CR-007`/`CR-008` tests.

## ADR-010: Hash Query-Param Deep-Focus Routing (`#/gantt?focus=<projectId>`) & Client-Side Projects Catalog Sorting/Pagination (CR-011)
- **Date:** `2026-12-24`
- **Source CR:** `CR-011`
- **Status:** `Accepted`
- **Decision:** Extend the lightweight hash router in `static/js/app.js` to parse URL query parameters (`#/<route>?key=val`) and pass `params` into `view.mount(container, ctx)` alongside `ctx.navigate(route, params)`, while implementing `#/projects` card-catalog sorting (`name_asc`, `start_asc`, `updated_desc`) and pagination (`12`/`24`/`48`) client-side over `GET /api/projects`.
- **Rationale:** Enables stateless, URL-visible cross-module deep-links ("Jump to Gantt") without global mutable state or breaking module isolation; client-side sort and pagination over `GET /api/projects` reuses the exact existing filter and Excel export API contract with zero backend churn.

## ADR-011: Dedicated `project_status_history` Audit Table, Explicit Reopen Endpoint & On-Demand History API (CR-012)
- **Date:** `2026-12-24`
- **Source CR:** `CR-012`
- **Status:** `Accepted`
- **Decision:** Persist project status transitions in a dedicated `project_status_history` SQLite table (`003_project_status_history.sql`, `ON DELETE CASCADE` to `projects`, with idempotent baseline backfill for pre-CR-012 projects), expose `GET /api/projects/{project_id}/status-history` (Admin & Viewer) for on-demand drawer inspection, enforce a server-side `409 PROJECT_CANCELLED_LOCKED` guard on `PUT /api/projects/{project_id}` (and `422` in Excel import) for `"Cancelled"` projects, and require an explicit Admin-only `POST /api/projects/{project_id}/reopen` endpoint that restores the most recent non-Cancelled `from_status` (`ORDER BY changed_at DESC, rowid DESC`, falling back to `"In Progress"`).
- **Rationale:** Keeps `GET /api/projects` catalog and Gantt list payloads lean and backward-compatible, prevents accidental mutation of closed/Cancelled records via API or Excel import, and guarantees deterministic prior-status restoration across repeated Cancel/Reopen cycles.


## ADR-012: Resources Leaver Filtering, CSS-Variable Gantt Column Resizer & Gradient Day Grid (`CR-013`)
- **Date:** `2026-12-25`
- **Status:** `Accepted`
- **Decision:** Perform trailing-`[X]` leaver filtering (`is_leaver_name`) in Python inside `app/modules/resources/service.py` (preserving `totalStoredRows` for empty-filter parity), resize the Gantt `Project / Lifecycle Phase` column via `--left-pane-width` on `.gantt-container` persisted in `localStorage` (`pmo_gantt_left_pane_width`), and paint per-day vertical grid lines via CSS `repeating-linear-gradient` in Day (`D`) zoom.
- **Rationale:** Keeps leaver detection non-destructive and immune to SQL wildcard quirks, synchronizes left-pane column width across all sticky rows without per-row DOM loops, and avoids tens of thousands of grid-line DOM nodes when viewing `ALL` FYs in Day zoom.


## ADR-013: Module-Scoped In-Memory Portfolio Filter Store, Non-Destructive Gantt Focus Overlay & Focused Export Parameter (`CR-014`)
- **Date:** `2026-12-25`
- **Source CR:** `CR-014`
- **Status:** `Accepted`
- **Decision:** Store the 8 synced Projects ↔ Gantt portfolio filters (`search`, `fiscalYear`, `sbu`, `technology`, `chargingType`, `clientEngagementId`, `status`, `ragHealth`) in an in-memory module at `static/js/modules/projects/filterStore.js` with an `initialized` flag (defaulting `fiscalYear` to `currentFiscalYear`) and monotonic `version` counter; implement Gantt's `"Jump to Gantt"` focus as a view-local non-destructive overlay with temporary `effectiveFiscalYear` rendering; and add an optional `projectId` query parameter to `GET /api/projects/excel/export` (`list_projects(..., project_id=...)`).
- **Rationale:** Keeps `static/js/shared/` 100% domain-agnostic by reusing the existing `gantt → projects` import boundary, enforces tab-session-only persistence per `CR-014`, lets `#/projects` detect external filter changes to reset pagination to page 1, preserves synced portfolio filters during single-project focus, and guarantees exact 1-project filtered Excel exports.
