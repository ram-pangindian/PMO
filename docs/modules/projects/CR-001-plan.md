# Implementation Plan: CR-001 - Web-Based PMO Project Gantt Chart Tracker

## Metadata
- **Source CR:** `Change Requests/CR-001.md`
- **Date:** `2026-12-22`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`
- **Files Inspected:** `Change Requests/CR-001.md`, `requirements.md`, `Roles/Planner/role.md`, `Roles/Planner/constraints.md`, `Roles/Planner/output_template.md`, `Roles/UIUX/role.md`, `Roles/UIUX/README.md`, `Roles/UIUX/layout/app-shell.md`, `Roles/UIUX/components/modal-upload.md`, `Roles/Developer/role.md`, `Roles/Developer/constraints.md`, `Roles/Developer/coding_standards.md`, `Roles/Developer/definition_of_done.md`, `Roles/QA/role.md` *(Greenfield repository — no existing `package.json`, source code, or `decisions.md` present.)*

## Summary & Scope Boundaries
- **Objective:** Build a web-based PMO Project Gantt Chart Tracker supporting Technology-driven lifecycle templates (`AI` vs. Standard SDLC), customizable phases and milestones, managed Client Engagements with inline creation, October 1 – September 30 Fiscal Year alignment (`FYXX`, `Q1`–`Q4`), multi-criteria search/filter/grouping, role-based read-only enforcement, and `.xlsx` bulk import/export.
- **Out of Scope:** User authentication/SSO and enterprise directory integration; drag-and-drop Gantt bar rescheduling/resizing; sub-tasks below lifecycle phases and dependency links; CSV/PDF/image import or export; project financials/budgets/chargeback calculations; resource capacity planning; notifications and audit logs.

## Technical Assumptions & Ambiguities

| Item | Recommended Interpretation | Escalate to BA? |
|---|---|---|
| Greenfield tech stack | Monorepo with `client/` (React 18 + TypeScript + Vite), `server/` (Node.js + Express + TypeScript + Prisma + SQLite), and `shared/` (domain types, enums, FY calendar utils, Zod schemas). | `No` |
| Role enforcement without SSO (`FR-9`, `AC-10`) | Implement a lightweight Role Context (`PMO Admin / Project Manager` vs. `Viewer / Executive`) via header `X-PMO-Role: admin \| viewer` enforced by Express middleware (`403 Forbidden` on write/import routes for `viewer`) plus a UI role-mode switcher in the App Shell header for testing/demo until SSO CR lands. | `No` |
| Phase dates outside parent project planned span | Auto-expand parent project `plannedStartDate` / `plannedEndDate` to encompass child phase planned dates on save, accompanied by a non-blocking informational notice (applied consistently in both form CRUD and Excel import). | `No` |
| Date representation & timezone safety | Store and exchange all planned/actual/milestone dates as ISO calendar strings (`YYYY-MM-DD`) and perform all FY/quarter/bar-width calculations in UTC date math to prevent local-timezone off-by-one shifts. | `No` |
| Excel workbook structure (`FR-10`, `FR-11`) | Use a 4-sheet `.xlsx` schema (`Projects`, `Phases`, `Milestones`, `Reference`) linked by `Project Code`, with Excel data-validation dropdowns referencing the `Reference` sheet. | `No` |
| Project deletion vs. archive | Implement hard delete with explicit confirmation modal warning that all child phases and milestones will be permanently removed (per CR Edge Cases). | `No` |

## Architecture Overview
A three-package TypeScript workspace separates domain rules, persistence/Excel processing, and UI rendering:
1. **`shared/` (Domain & Validation Layer):** Single source of truth for enums (`Technology`, `SBU`, `ChargingType`, `ProjectStatus`, `RagHealth`, `Role`), lifecycle phase templates (`AI` vs. Standard SDLC), Fiscal Year calendar utilities (`getFiscalYear()`, `getFiscalQuarter()`, `getFiscalYearBounds()`, `overlapsFiscalYear()`), and Zod validation schemas.
2. **`server/` (API, Persistence & Excel Layer):**
   - **Express REST API** with structured error handling, request logging, and `requireAdminRole` middleware enforcing `X-PMO-Role`.
   - **Prisma + SQLite** relational store (`ClientEngagement`, `Project`, `LifecyclePhase`, `Milestone`) with unique constraints (`Project.projectCode`, `ClientEngagement.normalizedName`) and `onDelete: Cascade` for phases/milestones.
   - **Excel Service (`exceljs`)** generating the 4-sheet template, executing atomic **all-or-nothing** bulk imports inside a single `prisma.$transaction`, and streaming filtered or full `.xlsx` exports.
3. **`client/` (Presentation Layer):**
   - **App Shell & Design Tokens** compliant with `Roles/UIUX/` (`Source Sans Pro`, approved CSS variables, `@fluentui/react-icons`).
   - **Gantt Workspace** combining toolbar (search, multi-filter, grouping, one-click reset, FY selector, Month/Quarter/FY zoom) with a custom sticky-header `GanttTimeline` rendering Planned vs. Actual bars, % Progress, Status, RAG Health, Milestones, and Today marker.
   - **Structured Forms & Modals** for Project/Phase/Milestone CRUD, inline Client Engagement autocomplete, Technology-switch confirmation, Delete confirmation, Excel Import Modal (with sheet/row error table and "Update existing projects" toggle), and Excel Export action.

### Interface & Data Contracts

#### Database Schema (Prisma / SQLite)
- **`ClientEngagement`**: `id` (UUID PK), `name` (String), `normalizedName` (String, unique — `trim().toLowerCase()`), `createdAt`
- **`Project`**: `id` (UUID PK), `projectCode` (String, unique), `projectName` (String), `technology` (Enum), `sbu` (Enum), `clientEngagementId` (FK → `ClientEngagement`), `chargingType` (Enum), `projectOwner` (String), `status` (Enum), `ragHealth` (Enum), `plannedStartDate` (`YYYY-MM-DD`), `plannedEndDate` (`YYYY-MM-DD`), `actualStartDate` (`YYYY-MM-DD?`), `actualEndDate` (`YYYY-MM-DD?`), `progressPercent` (Int `0–100`), `remarks` (String?), `createdAt`, `updatedAt`
- **`LifecyclePhase`**: `id` (UUID PK), `projectId` (FK → `Project`, Cascade), `name` (String), `sortOrder` (Int), `plannedStartDate` (`YYYY-MM-DD`), `plannedEndDate` (`YYYY-MM-DD`), `actualStartDate` (`YYYY-MM-DD?`), `actualEndDate` (`YYYY-MM-DD?`), `progressPercent` (Int `0–100`), `status` (Enum)
- **`Milestone`**: `id` (UUID PK), `projectId` (FK → `Project`, Cascade), `name` (String), `targetDate` (`YYYY-MM-DD`), `actualDate` (`YYYY-MM-DD?`), `isCompleted` (Boolean)

#### REST API Endpoints
| Method & Path | Role | Purpose |
|---|---|---|
| `GET /api/projects` | Admin, Viewer | List projects with nested `phases`, `milestones`, and `clientEngagement`. Supports query params: `search`, `fiscalYear` (e.g., `FY27`), `sbu`, `technology`, `chargingType`, `clientEngagementId`, `status`, `ragHealth`. |
| `GET /api/projects/:id` | Admin, Viewer | Retrieve single project with phases & milestones. |
| `POST /api/projects` | Admin only | Create project (auto-populates default lifecycle phases if `phases` omitted; inline creates/deduplicates `ClientEngagement` if new name supplied). |
| `PUT /api/projects/:id` | Admin only | Update project, phases (add/edit/rename/reorder/remove), and milestones atomically; auto-expands parent planned span if needed. |
| `DELETE /api/projects/:id` | Admin only | Delete project and cascade-delete its phases and milestones. |
| `GET /api/engagements` | Admin, Viewer | List all Client Engagements (sorted alphabetically) for autocomplete & filters. |
| `POST /api/engagements` | Admin only | Create Client Engagement with trimmed, case-insensitive deduplication (returns existing or creates new). |
| `GET /api/excel/template` | Admin only | Download standardized 4-sheet `.xlsx` import template with `Reference` enum dropdowns. |
| `POST /api/excel/import` | Admin only | Multipart `.xlsx` upload + `updateExisting` (`true\|false`). Validates all sheets/rows; returns `422` with `{ errors: [{ sheet, row, field, message }] }` on any failure, or `200` with `{ created, updated, engagementsCreated }` on full success. |
| `GET /api/excel/export` | Admin, Viewer | Export `.xlsx` workbook (`scope=filtered\|all` + active filter params). Returns `400` `{ code: "EMPTY_EXPORT", message }` when zero projects match. |

#### Excel Workbook Contract (`.xlsx`)
- **Sheet 1 `Projects`:** `Project Code*`, `Project Name*`, `Technology*`, `SBU*`, `Client Engagement*`, `Charging Type*`, `Project Owner / PM*`, `Status*`, `RAG Health*`, `Planned Start Date*`, `Planned End Date*`, `Actual Start Date`, `Actual End Date`, `% Progress`, `Remarks / Notes`
- **Sheet 2 `Phases`:** `Project Code*`, `Phase Order*`, `Phase Name*`, `Planned Start Date*`, `Planned End Date*`, `Actual Start Date`, `Actual End Date`, `% Progress`, `Status*`
- **Sheet 3 `Milestones`:** `Project Code*`, `Milestone Name*`, `Target Date*`, `Actual Date`, `Completed` (`Yes`/`No`)
- **Sheet 4 `Reference`:** Valid values for `Technology`, `SBU`, `Charging Type`, `Status`, `RAG Health` (bound to Excel data-validation lists).

### Architecture Decisions *(sync to `decisions.md`)*
| ADR ID | Decision | Rationale | Trade-offs / Alternatives |
|---|---|---|---|
| `ADR-001` | Monorepo with React + Vite + TypeScript (`client/`), Express + TypeScript (`server/`), and shared domain package (`shared/`). | Single language across stack; shared Zod schemas and FY calendar logic eliminate client/server validation drift. | Rejected Next.js full-stack to keep API/client boundaries explicit and simple for a standalone PMO module. |
| `ADR-002` | SQLite via Prisma ORM for persistence. | Zero external DB setup, prebuilt Windows binaries, schema migrations, and atomic `$transaction` support for all-or-nothing Excel imports. | Rejected raw JSON files (weak transactionality) and `better-sqlite3` directly (native Windows build-tool risk). |
| `ADR-003` | Purpose-built React Gantt timeline (`GanttTimeline`) instead of third-party Gantt library. | CR-001 excludes drag-and-drop and dependencies while requiring custom Oct 1–Sep 30 FY headers, Planned vs. Actual dual bars, Milestones, and strict UIUX token compliance. | Rejected DHTMLX/Bryntum (commercial licensing) and Frappe Gantt (poor FY/dual-bar/design-token fit). |
| `ADR-004` | Use `exceljs` for `.xlsx` template, import, and export. | Actively maintained MIT library supporting multi-sheet workbooks, data-validation dropdowns, and buffer parsing. | Rejected SheetJS `xlsx` community edition (stale npm release, security advisories, no free styling/validations). |
| `ADR-005` | Header-based role context (`X-PMO-Role`) with backend middleware + UI switcher. | Enforces `AC-10` server-side (`403 Forbidden`) and client-side while keeping auth/SSO cleanly deferred to the future PMO platform CR. | Rejected frontend-only role hiding (fails API tamper protection). |

## Dependencies
- **External:** `react`, `react-dom`, `vite`, `typescript`, `@fluentui/react-icons`, `express`, `cors`, `multer`, `zod`, `prisma`, `@prisma/client`, `exceljs`, `vitest`, `@testing-library/react`, `supertest`, `playwright` (E2E), `eslint`.
- **Internal:** Design system specs in `Roles/UIUX/` (`foundations/`, `layout/app-shell.md`, `components/modal-upload.md`, `components/buttons.md`, `components/data-tables.md`, `components/search.md`).

## Task Breakdown

### Milestone 1: UI/UX Design & Feasibility Gate

#### T-01: Produce UI/UX Design Specification for CR-001
- **Owner:** `UI/UX Designer`
- **Depends On:** `None`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-7, AC-9, AC-10, AC-11, AC-12, AC-13`
- **Target Files:**
  - Create: `designs/CR-001-design.md`
- **Objective:** Define build-ready screen specs, layout grids, exact CSS tokens (`Roles/UIUX/foundations/`), Fluent UI icons, component states, responsive breakpoints, and ARIA attributes for: (1) App Shell + Role Switcher + Gantt Workspace toolbar, (2) Gantt Timeline (grouped/flat rows, expandable phases, Planned vs. Actual bars, % Progress, Status/RAG badges, Milestone diamonds, `FYXX`/`Q1`–`Q4` headers, Today marker, empty & no-results states), (3) Project/Phase/Milestone CRUD Drawer/Modal + Inline Client Engagement Autocomplete + Tech-Switch Confirmation + Delete Confirmation, and (4) Excel Import Modal (adapting `modal-upload.md` for `.xlsx`, template download, "Update existing projects" toggle, sheet/row error summary) & Export action.
- **Completion / Verification Criteria:**
  - [ ] Spec follows `Roles/UIUX/output_template.md` and uses only approved tokens and Fluent UI icons.
  - [ ] Viewer read-only states (hidden/disabled write & import actions; visible Export) are explicitly specified.
  - [ ] Status set to `Ready for Feasibility Check`.
- **Complexity:** `High`

#### T-02: Planner UI/UX Feasibility Check Gate
- **Owner:** `Planner`
- **Depends On:** `T-01`
- **Covers ACs:** `Tech Enabler`
- **Target Files:**
  - Modify: `plans/CR-001-plan.md` *(if any contract adjustments arise)*
- **Objective:** Review `designs/CR-001-design.md` to confirm component feasibility, API/data contract alignment, and zero scope creep before frontend tasks (`T-07`–`T-10`) begin.
- **Completion / Verification Criteria:**
  - [ ] All UI screens map cleanly to defined API contracts and domain models.
  - [ ] Sign-off recorded to unblock `T-07`–`T-10`.
- **Complexity:** `Low`

---

### Milestone 2: Foundation, Domain Rules & Core Backend API

#### T-03: Monorepo Scaffold, Tooling & Prisma/SQLite Schema
- **Owner:** `Developer`
- **Depends On:** `None`
- **Covers ACs:** `Tech Enabler`
- **Target Files:**
  - Create: `package.json`, `tsconfig.base.json`, `dependencies.md`, `shared/package.json`, `server/package.json`, `server/prisma/schema.prisma`, `server/src/db.ts`, `client/package.json`, `client/vite.config.ts`, `client/index.html`
- **Objective:** Initialize npm workspaces (`shared`, `server`, `client`), TypeScript configs, ESLint, Vitest, and Prisma SQLite schema (`ClientEngagement`, `Project`, `LifecyclePhase`, `Milestone`) with initial migration and cascade delete rules.
- **Completion / Verification Criteria:**
  - [ ] `npm install`, `prisma migrate dev`, build, and lint succeed with zero errors.
  - [ ] Unique constraints enforced on `Project.projectCode` and `ClientEngagement.normalizedName`.
  - [ ] New packages documented in `dependencies.md`.
- **Complexity:** `Medium`

#### T-04: Shared Domain Contracts, Fiscal Year Engine & Lifecycle Templates
- **Owner:** `Developer`
- **Depends On:** `T-03`
- **Covers ACs:** `AC-1, AC-2, AC-4, AC-5, AC-6, AC-8`
- **Target Files:**
  - Create: `shared/src/enums.ts`, `shared/src/templates.ts`, `shared/src/fiscalYear.ts`, `shared/src/validation.ts`, `shared/src/types.ts`, `shared/src/index.ts`, `shared/src/__tests__/fiscalYear.test.ts`, `shared/src/__tests__/validation.test.ts`
- **Objective:** Implement all FR-1 enums, FR-2 lifecycle templates (`AI` 6 phases vs. Standard SDLC 6 phases), FR-5 Oct 1–Sep 30 Fiscal Year utilities (`getCurrentFiscalYear`, `getFiscalYearRange`, `getFiscalQuarters`, `projectOverlapsFiscalYear`), client engagement normalization (`trim().toLowerCase()`), and Zod schemas enforcing required fields, `0–100` progress, and `endDate >= startDate` for planned and actual dates.
- **Completion / Verification Criteria:**
  - [ ] Unit tests verify `FY27` = `2026-10-01` to `2027-09-30`, `Q1` = Oct–Dec, `Q2` = Jan–Mar, `Q3` = Apr–Jun, `Q4` = Jul–Sep.
  - [ ] Unit tests verify cross-FY overlap (e.g., Sep 2026 – Nov 2026 matches both `FY26` and `FY27`).
  - [ ] Unit tests verify `End < Start` rejection and both lifecycle template outputs.
- **Complexity:** `Medium`

#### T-05: Role Middleware & Projects / Phases / Milestones / Engagements REST API
- **Owner:** `Developer`
- **Depends On:** `T-04`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-6, AC-7, AC-8, AC-10`
- **Target Files:**
  - Create: `server/src/app.ts`, `server/src/index.ts`, `server/src/middleware/roleAuth.ts`, `server/src/middleware/errorHandler.ts`, `server/src/services/engagementService.ts`, `server/src/services/projectService.ts`, `server/src/routes/engagements.ts`, `server/src/routes/projects.ts`
- **Objective:** Build Express REST endpoints for Client Engagements and Projects (with nested Phases and Milestones), including: `X-PMO-Role` enforcement (`403` on writes for `viewer`), auto-population of default lifecycle phases on project creation when phases are omitted, parent planned-span auto-expansion when child phase dates exceed parent bounds, duplicate `Project Code` rejection (`409 Conflict`), inline case-insensitive Client Engagement creation, and multi-criteria search/filter querying (including cross-FY overlap).
- **Completion / Verification Criteria:**
  - [ ] Creating a project with `Technology = Web` auto-creates 6 Standard SDLC phases; `AI` auto-creates 6 AI Lifecycle phases.
  - [ ] Duplicate `Project Code` returns `409` with clear message; inverted dates return `400`.
  - [ ] `Viewer` role receives `403` on `POST`/`PUT`/`DELETE` routes and `200` on `GET` routes.
- **Complexity:** `High`

---

### Milestone 3: Excel `.xlsx` Import & Export Engine

#### T-06: Excel Template Download, All-or-Nothing Bulk Import & Filtered/Full Export API
- **Owner:** `Developer`
- **Depends On:** `T-05`
- **Covers ACs:** `AC-10, AC-11, AC-12, AC-13`
- **Target Files:**
  - Create: `server/src/services/excelTemplateService.ts`, `server/src/services/excelImportService.ts`, `server/src/services/excelExportService.ts`, `server/src/routes/excel.ts`
  - Modify: `server/src/app.ts`
- **Objective:** Implement `exceljs`-based `.xlsx` endpoints:
  - `GET /api/excel/template` (Admin only): generates 4-sheet workbook (`Projects`, `Phases`, `Milestones`, `Reference`) with headers and dropdown validations.
  - `POST /api/excel/import` (Admin only): validates `.xlsx` extension/MIME, non-empty workbook, required sheet headers, and every row across all sheets (enums, dates, `End >= Start`, in-file duplicate `Project Code`, orphan phase/milestone `Project Code`, and existing DB `Project Code` conflict unless `updateExisting=true`). Blocks entire upload on any error (`422` with sheet/row/field error list); commits atomically via `prisma.$transaction`, auto-creating deduplicated Client Engagements and default lifecycle phases when a project has no phase rows.
  - `GET /api/excel/export` (Admin & Viewer): exports either filtered projects or all projects into the import-compatible 4-sheet `.xlsx` format; returns `400` (`EMPTY_EXPORT`) if zero projects match.
- **Completion / Verification Criteria:**
  - [ ] Non-`.xlsx`, corrupted, empty, or header-mismatched files rejected cleanly without DB mutation.
  - [ ] Single invalid row in a multi-row workbook rolls back/blocks 100% of rows and returns exact sheet, row number, field, and reason.
  - [ ] Exported `.xlsx` can be re-imported cleanly (round-trip compatibility).
  - [ ] `Viewer` can call `/api/excel/export` (`200`) but receives `403` on `/api/excel/template` and `/api/excel/import`.
- **Complexity:** `High`

---

### Milestone 4: Frontend Gantt Workspace, Forms & Excel Workflows

#### T-07: App Shell, Design Tokens, Role Switcher & Gantt Toolbar
- **Owner:** `Developer`
- **Depends On:** `T-02, T-05`
- **Covers ACs:** `AC-5, AC-6, AC-7, AC-10`
- **Target Files:**
  - Create: `client/src/styles/tokens.css`, `client/src/styles/global.css`, `client/src/context/RoleContext.tsx`, `client/src/api/client.ts`, `client/src/components/AppShell.tsx`, `client/src/components/GanttToolbar.tsx`, `client/src/App.tsx`, `client/src/main.tsx`
- **Objective:** Implement the viewport-locked App Shell (`Roles/UIUX/layout/app-shell.md`), shared CSS design tokens, `RoleContext` (injecting `X-PMO-Role` header + role switcher in header), and the Gantt Toolbar with Search (Code, Name, Engagement, Owner), Multi-Filter (FY defaulting to current FY, SBU, Technology, Charging Type, Engagement, Status, RAG Health), Group By (`SBU`, `Client Engagement`, `Technology`, `Charging Type`, `None`), One-Click Reset, and Zoom controls (`Month`, `Quarter`, `Fiscal Year`).
- **Completion / Verification Criteria:**
  - [ ] Initial load defaults to current Fiscal Year (`Oct 1 – Sep 30`).
  - [ ] One-click Reset restores default unfiltered/unsearched view.
  - [ ] Switching to `Viewer / Executive` hides/disables Create and Import controls while keeping Search, Filter, Group, Zoom, and Export active.
- **Complexity:** `Medium`

#### T-08: Interactive Gantt Timeline Visualization Component
- **Owner:** `Developer`
- **Depends On:** `T-02, T-07`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-5, AC-6, AC-7`
- **Target Files:**
  - Create: `client/src/components/GanttTimeline.tsx`, `client/src/components/GanttHeader.tsx`, `client/src/components/GanttRow.tsx`, `client/src/components/StatusRagBadge.tsx`, `client/src/components/EmptyState.tsx`, `client/src/utils/ganttScale.ts`
- **Objective:** Build the horizontal Gantt timeline with sticky left project/phase hierarchy and scrollable right timeline canvas: `FYXX` and `Q1`–`Q4` (plus Month sub-headers in Month zoom) headers, vertical "Today" marker, collapsible group headers and expandable Project → Lifecycle Phase rows, distinct Planned vs. Actual bars (handling missing actual dates cleanly), % Progress fill, Status & RAG Health indicators, Milestone diamond markers with tooltips, cross-FY bar clipping/scrolling, and Empty / No-Results states (with quick Reset Filters button).
- **Completion / Verification Criteria:**
  - [ ] Switching zoom (`Month`, `Quarter`, `Fiscal Year`) rescales headers and bars accurately.
  - [ ] Cross-FY projects render cleanly in both overlapping FY views without layout overflow.
  - [ ] Projects/phases with no Actual dates render Planned bars without visual/console errors.
- **Complexity:** `High`

#### T-09: Project, Lifecycle Phase & Milestone CRUD Forms
- **Owner:** `Developer`
- **Depends On:** `T-02, T-05, T-07`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-8, AC-9, AC-10`
- **Target Files:**
  - Create: `client/src/components/ProjectFormModal.tsx`, `client/src/components/PhaseEditorList.tsx`, `client/src/components/MilestoneEditorList.tsx`, `client/src/components/ClientEngagementSelect.tsx`, `client/src/components/ConfirmDialog.tsx`
- **Objective:** Build structured CRUD forms for PMO Admin / Project Manager users:
  - Create/Edit Project form capturing all FR-1 fields with inline Client Engagement autocomplete + inline creation (trimmed, case-insensitive deduplication).
  - Auto-populate 6 Standard SDLC or 6 AI phases on Technology selection; prompt confirmation dialog when switching between `AI` and Standard SDLC on a project whose phases already have dates or progress (allowing replace or keep).
  - Phase customization (edit Planned/Actual dates, % Progress, Status; rename, reorder up/down, add custom phase, remove phase) and Milestone CRUD (name, target date, actual date, completed).
  - Client + server validation preserving form input on error (`End < Start`, duplicate `Project Code`), plus Delete confirmation modal explicitly warning that all phases and milestones will be removed.
  - Read-only Project Detail view for `Viewer / Executive` users.
- **Completion / Verification Criteria:**
  - [ ] Validation errors block save and retain all entered form values.
  - [ ] Technology switch confirmation triggers only when crossing `AI` ↔ Standard SDLC with existing phase dates/progress.
  - [ ] Saved changes immediately refresh the Gantt chart.
- **Complexity:** `High`

#### T-10: Excel Import Modal & Excel Export UI Workflows
- **Owner:** `Developer`
- **Depends On:** `T-02, T-06, T-07`
- **Covers ACs:** `AC-10, AC-11, AC-12, AC-13`
- **Target Files:**
  - Create: `client/src/components/ExcelImportModal.tsx`, `client/src/components/ExcelExportMenu.tsx`
  - Modify: `client/src/components/GanttToolbar.tsx`
- **Objective:** Implement the Excel Import Modal (aligned to `designs/CR-001-design.md` and `modal-upload.md`) with Template Download button, `.xlsx` drag-and-drop/browse dropzone, optional **"Update existing projects"** toggle (default off), and a structured sheet/row/field error report table on `422` validation failure. Implement the Excel Export menu offering **"Export Filtered View"** and **"Export All Projects"**, displaying a clear notification when zero projects match instead of triggering a broken download.
- **Completion / Verification Criteria:**
  - [ ] Import modal is accessible only to `PMO Admin / Project Manager`; Export menu is accessible to both roles.
  - [ ] Successful import refreshes Gantt projects and Client Engagement dropdowns immediately.
  - [ ] Empty export displays user-friendly notification without downloading an empty/corrupt file.
- **Complexity:** `Medium`

---

### Milestone 5: Testing, Reviews & QA Verification Gate

#### T-11: Automated Unit, Integration & E2E Test Suite
- **Owner:** `Developer`
- **Depends On:** `T-06, T-08, T-09, T-10`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13`
- **Target Files:**
  - Create: `server/src/__tests__/projects.api.test.ts`, `server/src/__tests__/excel.api.test.ts`, `client/src/__tests__/gantt.ui.test.tsx`, `e2e/cr-001.spec.ts`
- **Objective:** Write and execute automated tests covering all 13 Acceptance Criteria, role-enforcement boundaries (`403` on API + UI read-only), Excel all-or-nothing rollback, `updateExisting` toggle, cross-FY visibility, and edge/failure cases.
- **Completion / Verification Criteria:**
  - [ ] All unit, API integration, component, and E2E tests pass with zero failures.
  - [ ] Build, type-check, and lint pass cleanly.
- **Complexity:** `Medium`

#### T-12: Planner Architecture & Code Review Gate
- **Owner:** `Planner`
- **Depends On:** `T-11`
- **Covers ACs:** `Tech Enabler`
- **Target Files:**
  - Inspect: All files created/modified in `T-03`–`T-11`
- **Objective:** Review implementation against `plans/CR-001-plan.md`, `decisions.md`, and `Roles/Developer/coding_standards.md` before QA handoff.
- **Completion / Verification Criteria:**
  - [ ] No unauthorized scope additions, architectural deviations, or unhandled errors.
  - [ ] Review sign-off issued.
- **Complexity:** `Low`

#### T-13: UI/UX Post-Build Compliance Review Gate
- **Owner:** `UI/UX Designer`
- **Depends On:** `T-11`
- **Covers ACs:** `AC-5, AC-7, AC-9, AC-10, AC-11, AC-12, AC-13`
- **Target Files:**
  - Create: `designs/CR-001-ui-review.md`
- **Objective:** Inspect implemented screens against `designs/CR-001-design.md` and `Roles/UIUX/` design tokens, Fluent UI icon usage, responsive behavior, and accessibility (keyboard nav, ARIA, contrast).
- **Completion / Verification Criteria:**
  - [ ] `designs/CR-001-ui-review.md` returns `PASS` (or blocking fixes returned to Developer and re-verified).
- **Complexity:** `Low`

#### T-14: Independent QA Verification Gate
- **Owner:** `QA`
- **Depends On:** `T-12, T-13`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13`
- **Target Files:**
  - Create: `qa-reports/CR-001-report.md`
- **Objective:** Independently verify every Acceptance Criterion (`AC-1`–`AC-13`) and all edge/failure cases with reproducible evidence; issue `PASS` / `FAIL` verdict.
- **Completion / Verification Criteria:**
  - [ ] All 13 ACs verified with concrete evidence; zero open `Critical`/`High` defects.
- **Complexity:** `Medium`

## Risks & Rollback
| Risk | Category | Impact | Mitigation |
|---|---|---|---|
| Partial DB writes on multi-sheet Excel import failure | Data | High | Validate 100% of rows in memory before DB writes and wrap all mutations in a single `prisma.$transaction`. |
| Timezone off-by-one shifts on FY boundaries (Oct 1 / Sep 30) | Regression | Med | Store/transmit dates strictly as `YYYY-MM-DD` strings; perform all date arithmetic in UTC. |
| Role bypass via direct API calls by Viewer users | Security | High | Enforce `X-PMO-Role` middleware on every mutating Express route (`403 Forbidden`), not just UI visibility. |
| Malformed or oversized `.xlsx` uploads causing memory spikes | Perf / Security | Med | Enforce file extension/MIME check and `multer` file-size cap (e.g., 10 MB) before parsing with `exceljs`. |
| Horizontal scroll/alignment drift between Gantt header and rows | Regression | Med | Share a single timeline column-width/scale model (`ganttScale.ts`) across `GanttHeader` and `GanttRow`. |

- **Migration / Rollback Plan:** Greenfield schema (`server/prisma/migrations/`). Rollback via standard `git revert` and resetting the local SQLite database file (`prisma migrate reset`).

## Verification & AC Traceability
| CR Acceptance Criterion | Covered By Task(s) | Verification Method (Unit / Integration / E2E / UI Review) |
|---|---|---|
| `AC-1` (Create Standard SDLC Project) | `T-01, T-04, T-05, T-08, T-09, T-11, T-14` | Unit (templates) + API Integration + E2E |
| `AC-2` (Create AI Project) | `T-01, T-04, T-05, T-08, T-09, T-11, T-14` | Unit (templates) + API Integration + E2E |
| `AC-3` (Customize Phases & Milestones) | `T-01, T-05, T-08, T-09, T-11, T-14` | API Integration + Component + E2E |
| `AC-4` (Inline Client Engagement Creation) | `T-01, T-04, T-05, T-09, T-11, T-14` | Unit (dedup) + API Integration + E2E |
| `AC-5` (Fiscal Year Calendar & Navigation) | `T-01, T-04, T-07, T-08, T-11, T-13, T-14` | Unit (FY math) + UI Review + E2E |
| `AC-6` (Cross-FY Visibility) | `T-04, T-05, T-07, T-08, T-11, T-14` | Unit (overlap) + API Integration + E2E |
| `AC-7` (Search, Filter, and Group) | `T-01, T-05, T-07, T-08, T-11, T-13, T-14` | API Integration + Component + E2E |
| `AC-8` (Validation & Edge Cases) | `T-04, T-05, T-09, T-11, T-14` | Unit (Zod) + API Integration + E2E |
| `AC-9` (Technology Switch Confirmation) | `T-01, T-09, T-11, T-13, T-14` | Component + UI Review + E2E |
| `AC-10` (Read-Only Role Enforcement) | `T-01, T-05, T-06, T-07, T-09, T-10, T-11, T-13, T-14` | API Integration (`403`) + UI Review + E2E |
| `AC-11` (Excel Template Download & Valid Import) | `T-01, T-06, T-10, T-11, T-14` | API Integration + E2E |
| `AC-12` (Excel Import Validation & Conflict Handling) | `T-01, T-06, T-10, T-11, T-14` | API Integration (all-or-nothing & `updateExisting`) + E2E |
| `AC-13` (Excel Export) | `T-01, T-06, T-10, T-11, T-14` | API Integration (filtered/all/empty) + E2E |

### Edge & Failure Cases to Test
- `Planned End Date < Planned Start Date` and `Actual End Date < Actual Start Date` on both Project and Phase (form & Excel import).
- Duplicate `Project Code` on Create, Edit, and within the same Excel file.
- Existing `Project Code` on Excel import with `updateExisting = false` (blocked) vs. `updateExisting = true` (updated cleanly).
- Inline Client Engagement creation with leading/trailing spaces and mixed case (`"  Acme Corp "` vs. `"acme corp"`).
- Switching Technology between two Standard SDLC options (e.g., `Web` → `RPA`) should NOT prompt to replace phases, whereas `Web` ↔ `AI` with populated phase dates/progress MUST prompt.
- Cross-FY project (e.g., `2026-09-15` to `2026-11-15`) visible under both `FY26` and `FY27`.
- Projects/phases with missing Actual dates render without errors.
- Empty workspace state (0 projects) and No-Results filtered state (with working Reset button).
- Uploading `.csv`/`.txt`/corrupt `.xlsx`/empty workbook/missing required columns leaves DB completely unchanged.
- Exporting when 0 projects match active filters shows notification and does not download a broken file.
- Direct API write/import attempts with `X-PMO-Role: viewer` return `403 Forbidden` and preserve data.

## Documentation Updates
- [ ] Create `README.md` with local setup, migration, run, and test commands.
- [ ] Create/update `dependencies.md` listing approved packages and rationale.

## Handoff Instructions
- **Ready & `UI/UX Impact: Yes` → UI/UX Designer (`Roles/UIUX/`):** Execute `T-01` (`designs/CR-001-design.md`) and return for Planner Feasibility Check (`T-02`) before frontend tasks (`T-07`–`T-10`) start.
- **Ready → Developer (`Roles/Developer/`):** May begin backend/foundation tasks (`T-03`–`T-06`) immediately; execute frontend tasks (`T-07`–`T-10`) and tests (`T-11`) after `T-02` sign-off, then submit for Planner Code Review (`T-12`) and UI/UX Post-Build Review (`T-13`).
- **After `T-12` & `T-13` Pass → QA (`Roles/QA/`):** Execute `T-14` (`qa-reports/CR-001-report.md`) verifying `AC-1`–`AC-13`.
