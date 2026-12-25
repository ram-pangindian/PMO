# QA Verification Report: CR-001 - Web-Based PMO Project Gantt Chart Tracker

## Metadata
- **Source CR:** `Change Requests/CR-001.md`
- **Source Plan:** `plans/CR-001-plan.md` *(with `ADR-006` Python/FastAPI/SQLite/Vanilla ES Modules pivot in `decisions.md`)*
- **Date:** `2026-12-22`
- **QA Cycle:** `1`
- **Verdict:** `PASS`

## Executive Summary
The `CR-001` implementation satisfies all 13 approved Acceptance Criteria (`AC-1` through `AC-13`) across backend domain logic, REST API endpoints, role-based access control, `.xlsx` import/export workflows, and the Gantt workspace UI. All `15/15` automated `pytest` unit and API integration tests pass with `0` Critical, `0` High, and `0` Medium defects identified. The build is cleared for **Business Analyst / Client Sprint Review**.

## Automated Suite & Regression Check
| Suite / Check | Command Run | Result | Notes |
|---|---|---|---|
| Unit / Integration Tests | `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v` | `Pass` | `15 passed` (`tests/test_domain.py`: 5, `tests/test_projects_api.py`: 6, `tests/test_excel_api.py`: 4) |
| E2E / Functional Tests | `N/A` *(Browser E2E deferred per `ADR-006` — Node.js unavailable)* | `N/A` | UI-only interactions verified via code inspection of `static/js/` and `static/styles/`; static asset serving verified in `test_frontend_static_and_meta_endpoints`. |
| Lint / Type Check | `N/A` | `N/A` | Pydantic v2 request schemas (`app/schemas.py`) and strict Python `from __future__ import annotations` typing verified across `app/`. |

## Acceptance Criteria Traceability

| AC ID | Scenario Tested | Status | Evidence / Observed Result |
|---|---|---|---|
| `AC-1` | Create Standard SDLC Project (`Web`, `RPA`, `App`, `Others`) auto-populates 6 Standard SDLC phases and displays on Gantt | `Pass` | `tests/test_domain.py::test_lifecycle_templates` and `tests/test_projects_api.py::test_create_standard_sdlc_and_ai_projects` verify `POST /api/projects` (`201`) auto-populates `Initiation` → `Hypercare / Closure`; `static/js/modals.js` initializes 6 SDLC phases and `static/js/gantt.js` renders expandable project/phase rows immediately on save. |
| `AC-2` | Create AI Project (`Technology = AI`) auto-populates 6 AI Lifecycle phases | `Pass` | `tests/test_domain.py::test_lifecycle_templates` and `tests/test_projects_api.py::test_create_standard_sdlc_and_ai_projects` verify `POST /api/projects` (`201`) with `technology="AI"` populates `Problem Framing & Feasibility` → `Monitoring & Maintenance`; `static/js/modals.js` switches template on `AI` selection. |
| `AC-3` | Customize phases (add/remove/reorder/update Planned & Actual dates, % Progress, Status) & add Milestones with immediate Gantt reflection | `Pass` | `tests/test_projects_api.py::test_customize_phases_milestones_and_auto_expand_parent` verifies `PUT /api/projects/{id}` (`200`) persists custom phases, Actual dates, % Progress, Milestones, and auto-expands parent planned span (`2026-10-15` to `2027-04-15`). `static/js/modals.js` provides add/remove/up/down phase & milestone editors; `static/js/gantt.js` renders dual Planned/Actual bars, progress fill, and Milestone diamonds with tooltips. |
| `AC-4` | Inline Client Engagement creation with trimmed, case-insensitive deduplication and immediate reuse | `Pass` | `tests/test_domain.py::test_engagement_normalization` and `tests/test_projects_api.py::test_inline_engagement_deduplication` verify `"  Acme Corp  "` (`201`) and `"acme corp"` (`200`) resolve to a single record; `static/js/modals.js` combobox renders `+ Create "{name}"` inline and `refreshAll()` updates filter/form dropdowns. |
| `AC-5` | Fiscal Year calendar (`Oct 1 – Sep 30`, `FYXX`, `Q1`–`Q4` where `Q1` = Oct–Dec), default current FY, Today marker, Month/Quarter/FY zoom | `Pass` | `tests/test_domain.py::test_fiscal_year_oct_1_to_sep_30_boundaries` and `test_fiscal_quarters_mapping` verify `FY27` (`2026-10-01`–`2027-09-30`) and `Q1`–`Q4`. `static/js/app.js` initializes `filters.fiscalYear` from `/api/meta.currentFiscalYear`; `static/js/fiscalYear.js` & `static/js/gantt.js` render 2-tier `FYXX`/`Q1–Q4`/Month headers, red vertical `Today` line + pill, and `Month` / `Quarter` / `Fiscal Year` zoom controls. |
| `AC-6` | Cross-FY visibility (project spanning Sep 2026 – Nov 2026 appears in both `FY26` and `FY27`) | `Pass` | `tests/test_domain.py::test_cross_fy_project_overlap` and `tests/test_projects_api.py::test_cross_fy_filtering_multi_select_and_total_count` confirm `PRJ-CROSS-01` (`2026-09-15` to `2026-11-15`) appears in both `GET /api/projects?fiscalYear=FY26` and `FY27`; `static/js/fiscalYear.js` clips bars cleanly at canvas bounds with `◀` / `▶` indicators. |
| `AC-7` | Search (Code/Name/Engagement/Owner), multi-criteria filters (FY, SBU, Tech, Charging Type, Engagement, Status, RAG), grouping, and one-click Reset | `Pass` | `tests/test_projects_api.py::test_cross_fy_filtering_multi_select_and_total_count` verifies multi-value `sbu=CBPS,EUSS`, `ragHealth=Red`, and `search=Delta`. `static/js/app.js` & `static/js/gantt.js` implement all 6 multi-select popovers, `Group By` (`None`, `SBU`, `Client Engagement`, `Technology`, `Charging Type`), and `Reset` restoring default current FY and flat view. |
| `AC-8` | Validation & edge cases: block `End Date < Start Date` (project & phase) and duplicate `Project Code` without losing entered form data | `Pass` | `tests/test_projects_api.py::test_validation_and_role_enforcement` verifies `400` on inverted dates and `409 DUPLICATE_PROJECT_CODE` on duplicate code. `app/schemas.py` enforces Planned & Actual `End >= Start` for both `ProjectUpsertIn` and `PhaseIn`. `static/js/modals.js` validates client-side and retains `formState` across client and server errors (`400`/`409`). |
| `AC-9` | Technology switch confirmation when switching between `AI` and Standard SDLC on an existing project with populated phase data | `Pass` | `static/js/modals.js` (`openTechSwitchDialog` & `#f-tech` change handler) detects `AI` ↔ Standard SDLC transitions on existing projects with populated phases and prompts `Cancel` / `Keep Current Phases` / `Replace Phases`; switching between two Standard SDLC types (e.g., `Web` → `RPA`) does not prompt. |
| `AC-10` | Read-only Viewer / Executive enforcement (allow search/filter/group/zoom/detail/export; block create/edit/delete/import) | `Pass` | `tests/test_projects_api.py::test_validation_and_role_enforcement` and `tests/test_excel_api.py` verify `X-PMO-Role: viewer` receives `403 FORBIDDEN` on `POST/PUT/DELETE` project, `POST` engagement, `GET /api/excel/template`, and `POST /api/excel/import`, while receiving `200` on `GET` projects/engagements/meta and `/api/excel/export`. Frontend (`app.js`, `gantt.js`, `modals.js`) hides write/import controls, displays `Read-Only` badge, and opens `renderReadOnlyDrawer`. |
| `AC-11` | Excel template download & valid `.xlsx` import (`AI` + Standard SDLC, phases, milestones, new deduplicated Client Engagement) | `Pass` | `tests/test_excel_api.py::test_template_download_and_role_enforcement` and `test_valid_import_deduplication_and_auto_phases` verify 4-sheet template (`Projects`, `Phases`, `Milestones`, `Reference` with dropdown validations), auto-creation of 6 AI phases when omitted, custom phases/milestones import, and case-insensitive engagement deduplication (`created: 2, updated: 0, engagementsCreated: 1`). |
| `AC-12` | Excel import validation (non-`.xlsx`, invalid rows all-or-nothing rollback with sheet/row/field errors) & `Update existing projects` toggle | `Pass` | `tests/test_excel_api.py::test_all_or_nothing_validation_and_update_existing_toggle` verifies `.csv` rejected (`400`), mixed valid+invalid workbook returns `422` with structured `{sheet, row, field, message}` errors and `0` rows committed, existing `Project Code` blocked when `updateExisting=false` (`422`), and updated cleanly when `updateExisting=true` (`200`, `updated: 1`). `app/services/excel_service.py` also validates in-file duplicate codes, corrupt/empty workbooks, and orphan phase/milestone codes. |
| `AC-13` | Excel export (filtered view vs. all projects for both Admin and Viewer; graceful empty export handling) | `Pass` | `tests/test_excel_api.py::test_export_filtered_all_and_empty` verifies Viewer receives `400 EMPTY_EXPORT` on empty dataset, `200` with only matching project (`EXP-01`) for `scope=filtered&sbu=CBPS`, and `200` with all projects for `scope=all`, including `Phases`, `Milestones`, and `Reference` sheets compatible with re-import. Frontend displays warning toast on empty export without downloading a broken file. |

## Defect Log
None *(0 Critical, 0 High, 0 Medium defects found).*

## Non-Blocking Notes / Backlog Suggestions
- **LOW-001 (Duplicate DOM `id` on Phase Rows):** Resolved alongside `UI-001` by wrapping expanded phase rows in `<div class="gantt-phases-group" id="phases-{projectId}">`.
- **LOW-002 (Default Create Dates in Jan–Sep):** Derive default create dates from `currentFiscalYear` in a future polish pass.
- **LOW-003 (Incomplete Milestone Row Handling):** Optional inline validation on blank milestone rows in a future polish pass.

## Handoff Decision
- **Next Role:** **Business Analyst / Client** *(Ready for Sprint Review)*
