# Implementation Plan: CR-002 - Project Modal UX Enhancements, Auto-Calculated Progress, Date Ranges & Design System Alerts

## Metadata
- **Source CR:** `Change Requests/CR-002.md`
- **Date:** `2026-12-23`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`
- **Files Inspected:** `Change Requests/CR-002.md`, `requirements.md`, `decisions.md`, `Roles/UIUX/components/form-inputs.md`, `Roles/UIUX/components/alerts.md`, `app/domain.py`, `app/schemas.py`, `app/services/project_service.py`, `app/services/excel_service.py`, `app/main.py`, `static/index.html`, `static/styles/tokens.css`, `static/styles/app.css`, `static/js/app.js`, `static/js/modals.js`, `static/js/gantt.js`, `static/js/icons.js`, `tests/test_domain.py`, `tests/test_projects_api.py`, `tests/test_excel_api.py`

## Summary & Scope Boundaries
- **Objective:** Upgrade the New/Edit Project modal with scroll-position preservation during phase/milestone mutations, server- and client-enforced auto-calculated `% Progress` roll-up from lifecycle phases, consolidated `Style — Outlined` Planned & optional Actual Date Range controls (`MM/DD/YYYY – MM/DD/YYYY`), `Style — Outlined` form styling (`Roles/UIUX/components/form-inputs.md`), and standardized application-wide Toaster & Banner Alerts (`Roles/UIUX/components/alerts.md`) while preserving all prior Client manual edits.
- **Out of Scope:** Fiscal Year (`Oct 1 – Sep 30`) calendar/zoom/grouping changes; weighted `% Progress` calculations; converting the top Workspace Toolbar search/filter controls to `Style — Filled`; drag-and-drop Gantt rescheduling, SSO, CSV/PDF export, or financials.

## Client Manual Edits to Preserve (`AC-8`)
The following manual edits observed in the current workspace MUST NOT be reverted or overwritten:
1. `static/styles/app.css` (`.project-title-btn`): `color: var(--color-brand-primary);`
2. `static/styles/app.css` (`.tier-cell.fy-boundary`): `border-left: 0px solid var(--color-border-strong);`
3. `static/styles/app.css` (`.grid-column-line.fy-boundary`): `background: #FFFFFF; /* var(--color-border-strong); */`

## Technical Assumptions & Ambiguities

| Item | Recommended Interpretation | Escalate to BA? |
|---|---|---|
| Rounding parity between Python and JS for `.5` phase averages (`FR-2`) | Use **half-up rounding** (`math.floor(avg + 0.5)` in Python and `Math.round(avg)` in JS) so backend and frontend never disagree on `.5` averages (e.g., `75.5` → `76%`). Documented in `ADR-007`. | `No` |
| Backwards compatibility of `progressPercent` in `POST/PUT /api/projects` | Keep `progressPercent: Optional[int] = 0` accepted in `ProjectUpsertIn` so existing API callers do not get `400` errors, while server services always compute and persist the phase roll-up average. | `No` |
| Toaster Alert corner placement (`FR-5`) | UI/UX Designer will finalize **top-right vs. bottom-right** in `designs/CR-002-design.md` (`T-01`). Planner technical note: top-right (`top: 76px; right: 24px`) avoids overlapping the bottom Gantt Legend footer and modal/drawer action footers. | `No` |
| Excel Import `Projects` sheet `% Progress` column (`FR-2`, `Edge Cases`) | Retain the `% Progress` column in the 4-sheet `.xlsx` template/export for schema compatibility; during `import_workbook`, always compute and store project `% Progress` from the project's phases (explicit `Phases` rows or auto-generated `0%` default phases). | `No` |
| `Date Range` manual typing vs. popover picker (`FR-4`) | Support both a calendar/date-pair popover (`Start Date`, `End Date`, plus `Clear` for optional Actual range) and direct formatted display (`MM/DD/YYYY – MM/DD/YYYY` or `MM/DD/YYYY – Ongoing`), persisting `YYYY-MM-DD` ISO strings. | `No` |

## Architecture Overview
Changes span three existing layers without adding any external runtime dependencies (aligned to `ADR-006`):
1. **Domain & Backend (`app/domain.py`, `app/schemas.py`, `app/services/project_service.py`, `app/services/excel_service.py`):**
   - Add `calculate_project_progress(phases)` in `app/domain.py` using half-up integer rounding (`0` when `phases` is empty).
   - Call `calculate_project_progress()` inside `create_project()`, `update_project()`, and `import_workbook()` so every persisted project's `progress_percent` is strictly derived from its phases.
2. **Frontend Reusable Components (`static/js/alerts.js`, `static/js/dateRange.js`, `static/js/icons.js`, `static/styles/app.css`):**
   - `alerts.js`: Standardized **Toaster Alert** manager (white card, `4px` semantic left bar, `24px` circular status badge, `×` dismiss, Timed auto-dismiss with hover/focus pause, ARIA `role="alert"` / `role="status"`) and **Banner Alert** renderer for full-width in-modal notices.
   - `dateRange.js`: Reusable `Style — Outlined` Date Range control rendering `MM/DD/YYYY – MM/DD/YYYY` (and `MM/DD/YYYY – Ongoing` for optional Actual dates), popover picker with Start/End inputs + Clear button, and ISO `YYYY-MM-DD` value binding + `End >= Start` validation.
3. **Project Modal Refactor (`static/js/modals.js`, `static/js/app.js`):**
   - Preserve `#project-form.scrollTop` across structural re-renders (add/reorder/remove phase, add/remove milestone, tech switch, validation re-render); update read-only `% Progress` live on `.ph-pct` `input` events without destroying DOM focus or scroll.
   - Convert all New/Edit Project modal inputs to `Style — Outlined` (`form-inputs.md`), replace editable project `% Progress` with the borderless `Read-Only` variant, replace 4 date inputs with 2 Date Range controls (Project & Phase levels), and route all toasts/banners through `alerts.js`.

### Interface & Data Contracts
- **REST API Endpoints:** Unchanged paths and response shapes (`GET/POST/PUT/DELETE /api/projects`, `POST /api/excel/import`, `GET /api/excel/export`).
- **Derived Field Rule:** `project.progressPercent` returned by `POST /api/projects`, `PUT /api/projects/:id`, and `POST /api/excel/import` is always `calculate_project_progress(project.phases)`.
- **Date Range Serialization Contract:**
  - Planned (required): `{ plannedStartDate: "YYYY-MM-DD", plannedEndDate: "YYYY-MM-DD" }` → displays `MM/DD/YYYY – MM/DD/YYYY`.
  - Actual (optional):
    - Empty: `{ actualStartDate: null, actualEndDate: null }` → displays empty (resting floating label).
    - Complete: `{ actualStartDate: "YYYY-MM-DD", actualEndDate: "YYYY-MM-DD" }` → displays `MM/DD/YYYY – MM/DD/YYYY`.
    - Ongoing: `{ actualStartDate: "YYYY-MM-DD", actualEndDate: null }` → displays `MM/DD/YYYY – Ongoing`.

### Architecture Decisions *(sync to `decisions.md`)*
| ADR ID | Decision | Rationale | Trade-offs / Alternatives |
|---|---|---|---|
| `ADR-007` | Server-enforced half-up simple average `% Progress` roll-up (`math.floor(avg + 0.5)` / `Math.round(avg)`). | Guarantees 100% parity between Python backend and JS live preview (avoiding Python's banker's rounding mismatch on `.5`) and prevents stale client/Excel values from drifting from phase progress. | Rejected trusting client-sent `progressPercent` (drift risk) and rejected Python built-in `round()` (banker's rounding disagrees with JS `Math.round`). |

## Dependencies
- **External:** None *(zero new packages required; uses existing Python 3.10 + FastAPI + SQLite + openpyxl + Vanilla ES Modules).*
- **Internal:** `Roles/UIUX/components/form-inputs.md`, `Roles/UIUX/components/alerts.md`, `designs/CR-001-design.md`, and Client manual edits in `static/styles/app.css`.

## Task Breakdown

### Milestone 1: UI/UX Design & Feasibility Gate

#### T-01: Produce UI/UX Design Specification for CR-002
- **Owner:** `UI/UX Designer`
- **Depends On:** `None`
- **Covers ACs:** `AC-1, AC-2, AC-4, AC-5, AC-6, AC-7`
- **Target Files:**
  - Create: `designs/CR-002-design.md`
- **Objective:** Define build-ready specifications following `Roles/UIUX/components/form-inputs.md` and `Roles/UIUX/components/alerts.md` for:
  1. New & Edit Project Modal using `Style — Outlined` inputs exclusively (notched floating labels, `44px–48px` height, `#A8A8A8` default / `#1C1C1C` hover / `2px #5236AB` focus / `#B00020` error, borderless `Read-Only` calculated `% Progress`, Percentage Input with `%` suffix on phases, `form-inputs.md` Checkbox for Milestone `Done`).
  2. Consolidated **Planned Date Range** (required) and **Actual Date Range** (optional: Empty, `MM/DD/YYYY – MM/DD/YYYY`, `MM/DD/YYYY – Ongoing`, Clear) controls and popover interaction at both Project and Phase levels.
  3. Standardized **Toaster Alerts** (deciding final placement: **top-right vs. bottom-right**, Timed auto-dismiss with hover/focus pause, `4px` left bar, `24px` circular badges, `×` dismiss) and **Banner Alerts** for modal-level notices.
- **Completion / Verification Criteria:**
  - [ ] Uses only approved `Roles/UIUX/` tokens, `Style — Outlined` rules (no mixed `Style — Filled`), and `alerts.md` semantic variants.
  - [ ] Final Toaster placement (top-right vs. bottom-right) is explicitly decided and justified.
  - [ ] Status set to `Ready for Feasibility Check`.
- **Complexity:** `Medium`

#### T-02: Planner UI/UX Feasibility Check Gate
- **Owner:** `Planner`
- **Depends On:** `T-01`
- **Covers ACs:** `Tech Enabler`
- **Target Files:**
  - Inspect: `designs/CR-002-design.md`
- **Objective:** Confirm Vanilla ES Module + CSS feasibility of the Outlined notched labels, Date Range popover, and Alerts system, and confirm zero scope creep before `T-05`–`T-07` start.
- **Completion / Verification Criteria:**
  - [ ] Feasibility sign-off issued to unblock `T-05`, `T-06`, and `T-07`.
- **Complexity:** `Low`

---

### Milestone 2: Backend `% Progress` Roll-Up & Automated Tests

#### T-03: Server-Side Auto-Calculated Project `% Progress` Roll-Up
- **Owner:** `Developer`
- **Depends On:** `None`
- **Covers ACs:** `AC-2, AC-3`
- **Target Files:**
  - Modify: `app/domain.py`, `app/schemas.py`, `app/services/project_service.py`, `app/services/excel_service.py`
- **Objective:** Implement `calculate_project_progress(phases)` in `app/domain.py` using half-up integer rounding (`0` when `phases` is empty). Enforce server-side calculation in `create_project()`, `update_project()`, and `import_workbook()` so persisted `progress_percent` always equals the rounded simple average of the project's phases. Keep `progressPercent` optional (`default=0`) in `ProjectUpsertIn` for backwards compatibility.
- **Completion / Verification Criteria:**
  - [ ] Project with phases `[100, 50, 0]` saves and returns `progressPercent == 50`.
  - [ ] Project with `0` phases saves and returns `progressPercent == 0`.
  - [ ] Excel import calculates `progressPercent` from imported `Phases` rows (or `0` when default phases are auto-generated).
- **Complexity:** `Low`

#### T-04: Backend Unit & Integration Tests for `% Progress` Roll-Up & CR-001 Regression
- **Owner:** `Developer`
- **Depends On:** `T-03`
- **Covers ACs:** `AC-2, AC-3, AC-8`
- **Target Files:**
  - Modify: `tests/test_domain.py`, `tests/test_projects_api.py`, `tests/test_excel_api.py`
- **Objective:** Add unit tests for `calculate_project_progress()` (`[] → 0`, `[100, 50, 0] → 50`, `[100, 51] → 76` half-up rounding), API CRUD tests verifying server roll-up on create/update/0-phase removal, and Excel import tests verifying phase roll-up (updating `test_all_or_nothing_validation_and_update_existing_toggle` in `tests/test_excel_api.py` to include a `100%` phase row for `UPD-01` under CR-002 rules).
- **Completion / Verification Criteria:**
  - [ ] Full `pytest` suite passes with zero failures and zero regressions across all `CR-001` tests.
- **Complexity:** `Low`

---

### Milestone 3: Frontend Standardized Alerts, Date Ranges & Outlined Project Modal

#### T-05: Standardized Application-Wide Alerts System (`alerts.md`)
- **Owner:** `Developer`
- **Depends On:** `T-02`
- **Covers ACs:** `AC-7`
- **Target Files:**
  - Create: `static/js/alerts.js`
  - Modify: `static/js/app.js`, `static/js/modals.js`, `static/js/icons.js`, `static/styles/app.css`, `static/index.html`
- **Objective:** Implement `alerts.js` per `designs/CR-002-design.md` and `Roles/UIUX/components/alerts.md`:
  - **Toaster Alerts:** White `#FFFFFF` card, `1px solid #EFEFEF` border + `4px` semantic left bar (`#F1A425` Warning, `#18A86C` Success, `#5236AB` Info, `#B00020` Error), `24px` circular status badge, `×` dismiss (`aria-label="Dismiss alert"`), Timed auto-dismiss (`5000ms`) with pause on hover/focus, proper `role="alert"` / `role="status"` ARIA attributes, positioned per `designs/CR-002-design.md`.
  - **Banner Alerts:** Full-width (`100%`) container banners replacing legacy `.info-banner` and `.error-banner` in Project Modal and Excel Import Modal.
  - Wire every alert trigger across Project Create/Edit/Delete, validation errors, Excel Export (success/empty warning/error), Excel Import (success/validation error/template error), `403` permission errors, and API/network errors.
- **Completion / Verification Criteria:**
  - [ ] Zero legacy `.toast` / `.info-banner` / `.error-banner` styles remain in use.
  - [ ] Hovering or focusing a Timed Toaster Alert pauses its auto-dismiss timer; clicking `×` dismisses immediately.
- **Complexity:** `Medium`

#### T-06: Reusable `Style — Outlined` Date Range Control
- **Owner:** `Developer`
- **Depends On:** `T-02`
- **Covers ACs:** `AC-4, AC-5, AC-6`
- **Target Files:**
  - Create: `static/js/dateRange.js`
  - Modify: `static/js/icons.js`, `static/styles/app.css`
- **Objective:** Build the reusable `Style — Outlined` Date Range control (`MM/DD/YYYY – MM/DD/YYYY` display, trailing `18px` calendar icon, notched floating label) with a popover supporting:
  - Required **Planned Date Range** (`Start Date*`, `End Date*`, Apply/Close).
  - Optional **Actual Date Range** (`Start Date`, `End Date` optional for `Start – Ongoing`, `Clear` button, Apply/Close).
  - Live `MM/DD/YYYY` ↔ ISO `YYYY-MM-DD` conversion, `End >= Start` validation, inline `#B00020` error message slot, and keyboard accessibility (`Escape` close, `aria-describedby`, `aria-invalid`).
- **Completion / Verification Criteria:**
  - [ ] Supports Empty, `MM/DD/YYYY – MM/DD/YYYY`, `MM/DD/YYYY – Ongoing`, and Clear states cleanly.
  - [ ] Blocks `End < Start` with inline `#B00020` error without clearing sibling form values.
- **Complexity:** `High`

#### T-07: Project Modal Refactor — Scroll Preservation, Read-Only Progress & `Style — Outlined`
- **Owner:** `Developer`
- **Depends On:** `T-02, T-03, T-05, T-06`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-8`
- **Target Files:**
  - Modify: `static/js/modals.js`, `static/styles/app.css`
- **Objective:** Update the New/Edit Project modal in `static/js/modals.js` and `static/styles/app.css`:
  1. **Scroll Preservation (`AC-1`):** Capture `#project-form.scrollTop` before any `render()` call and restore it immediately after DOM update (scroll to first invalid field only on failed Submit). Update live read-only `% Progress` in place on `.ph-pct` `input` events without triggering full DOM re-render.
  2. **Auto-Calculated Read-Only `% Progress` (`AC-2`):** Remove editable `#f-pct` input; render borderless `Read-Only` calculated `% Progress` (`Math.round(avg)`, `0%` when 0 phases) updating live on phase `%` input, phase add, and phase remove. Validate individual phase `% Progress` (`0–100`, non-empty) with inline `#B00020` error without breaking live roll-up.
  3. **`Style — Outlined` Styling (`AC-4`):** Apply `form-inputs.md` `Style — Outlined` notched floating-label styling to all Project modal controls (text, select, engagement combobox, textarea, phase percentage with `%` suffix, milestone checkbox with circular halo).
  4. **Consolidated Date Ranges (`AC-5`, `AC-6`):** Replace separate Start/End inputs with `dateRange.js` Planned Date Range and optional Actual Date Range on both Project Details and every Lifecycle Phase card.
  5. **Preserve Client Manual Edits (`AC-8`):** Keep `.project-title-btn`, `.tier-cell.fy-boundary`, and `.grid-column-line.fy-boundary` manual edits untouched.
- **Completion / Verification Criteria:**
  - [ ] Adding, reordering, or removing phases/milestones while scrolled mid-modal preserves `scrollTop` without jumping to top.
  - [ ] Changing any phase's `% Progress` updates the read-only Project `% Progress` immediately without losing focus.
  - [ ] All 3 Client manual CSS edits in `static/styles/app.css` remain intact.
- **Complexity:** `High`

---

### Milestone 4: Reviews & Independent QA Verification Gate

#### T-08: Planner Architecture & Code Review Gate
- **Owner:** `Planner`
- **Depends On:** `T-04, T-05, T-06, T-07`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8`
- **Target Files:**
  - Inspect: All modified/created files in `app/`, `static/`, `tests/`
- **Objective:** Verify adherence to `plans/CR-002-plan.md`, `ADR-007`, zero scope creep, clean error handling, and strict preservation of Client manual edits.
- **Completion / Verification Criteria:**
  - [ ] Review verdict `PASS` issued.
- **Complexity:** `Low`

#### T-09: UI/UX Post-Build Compliance Review Gate
- **Owner:** `UI/UX Designer`
- **Depends On:** `T-07`
- **Covers ACs:** `AC-1, AC-2, AC-4, AC-5, AC-6, AC-7`
- **Target Files:**
  - Create: `designs/CR-002-ui-review.md`
- **Objective:** Verify implemented Project modal (`Style — Outlined`, Read-Only `% Progress`, Date Range controls), Alerts (`alerts.md`), responsive behavior, and WCAG 2.1 AA accessibility against `designs/CR-002-design.md`.
- **Completion / Verification Criteria:**
  - [ ] `designs/CR-002-ui-review.md` returns `PASS`.
- **Complexity:** `Low`

#### T-10: Independent QA Verification Gate
- **Owner:** `QA`
- **Depends On:** `T-08, T-09`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8`
- **Target Files:**
  - Create: `qa-reports/CR-002-report.md`
- **Objective:** Independently verify `AC-1`–`AC-8`, run full `pytest` suite (including `CR-001` regression), and verify live browser interactions, Date Range edge cases, Alerts timing/pause, and preserved Client manual edits.
- **Completion / Verification Criteria:**
  - [ ] All 8 ACs verified with reproducible evidence; zero open `Critical`/`High` defects.
- **Complexity:** `Medium`

## Risks & Rollback
| Risk | Category | Impact | Mitigation |
|---|---|---|---|
| Overwriting Client's manual CSS edits in `static/styles/app.css` | Regression | High | Explicitly list exact preserved selectors in plan and verify via diff in `T-08` & `T-10`. |
| Python `round()` banker's rounding diverging from JS `Math.round()` on `.5` averages | Data | Med | Use `math.floor(avg + 0.5)` in Python (`ADR-007`) and add explicit `.5` boundary unit tests in `T-04`. |
| Existing `CR-001` Excel test (`UPD-01` expecting `100%` without phase rows) failing after roll-up enforcement | Regression | Med | Update `test_all_or_nothing_validation_and_update_existing_toggle` in `T-04` to supply a `100%` phase row and add explicit test for 0-phase / omitted-phase `0%` roll-up. |
| Date Range popover clipping inside scrollable `.modal-body` | Regression | Med | Render popover with smart upward/downward flip or portal positioning so bottom phase cards remain unobstructed. |

- **Migration / Rollback Plan:** No DB schema migration required (`projects.progress_percent` column is unchanged). Standard `git revert` cleanly rolls back `CR-002`.

## Verification & AC Traceability
| CR Acceptance Criterion | Covered By Task(s) | Verification Method (Unit / Integration / E2E / UI Review) |
|---|---|---|
| `AC-1` (Scroll Position Preserved) | `T-01, T-07, T-08, T-09, T-10` | Browser Interaction Check + UI Review + QA |
| `AC-2` (Read-Only Auto-Calculated `% Progress` in Modal) | `T-01, T-03, T-07, T-08, T-09, T-10` | Unit + Browser Interaction Check + UI Review + QA |
| `AC-3` (Server & Gantt `% Progress` Consistency) | `T-03, T-04, T-07, T-08, T-10` | Unit + API Integration (CRUD & Excel) + Browser Gantt Check |
| `AC-4` (`Style — Outlined` Project Modal) | `T-01, T-07, T-08, T-09, T-10` | UI Review + QA Visual/Token Inspection |
| `AC-5` (Planned Date Range Control) | `T-01, T-06, T-07, T-08, T-09, T-10` | Browser Interaction + API Validation + UI Review + QA |
| `AC-6` (Optional Actual Date Range with Ongoing Support) | `T-01, T-06, T-07, T-08, T-09, T-10` | Browser Interaction (Empty / Ongoing / Range / Clear) + Gantt Check |
| `AC-7` (Standardized Alerts Across All Actions) | `T-01, T-05, T-08, T-09, T-10` | UI Review + Browser Verification (CRUD, Export/Import, 403, Timer Pause) |
| `AC-8` (Existing Manual Code & Regression Integrity) | `T-04, T-07, T-08, T-09, T-10` | Full `pytest` Suite + CSS Diff Check + `CR-001` Regression Check |

### Edge & Failure Cases to Test
- Removing all lifecycle phases (`0` phases) → Project `% Progress` displays and saves as `0%` without divide-by-zero.
- Phase `% Progress` empty, negative (`-5`), or `> 100` (`150`) → shows inline `#B00020` error, blocks save, and does not crash live average calculation.
- Phase `% Progress` values `[100, 50, 0]` → `50%`; `[100, 51]` → `76%` (half-up rounding parity).
- Planned or Actual Date Range with `End Date < Start Date` → shows inline `#B00020` error, blocks save, preserves all other entered fields.
- Actual Date Range set to `Start – Ongoing` (`actualEndDate = null`) → saves cleanly and renders ongoing dashed-edge Actual bar on Gantt; clicking Clear resets both dates to `null`.
- Timed Toaster Alert pauses auto-dismiss while hovered or keyboard-focused and dismisses immediately on `×`.
- Viewer role cannot edit fields/date ranges, sees auto-calculated `% Progress` in Read-Only Detail view, and receives standardized Alerts on Excel Export / Empty Export warning.

## Documentation Updates
- [ ] Append `ADR-007` to `decisions.md`.

## Handoff Instructions
- **Ready & `UI/UX Impact: Yes` → UI/UX Designer (`Roles/UIUX/`):** Execute `T-01` (`designs/CR-002-design.md`) and return for Planner Feasibility Check (`T-02`) before frontend tasks (`T-05`–`T-07`) start.
- **Ready → Developer (`Roles/Developer/`):** May begin backend tasks (`T-03`, `T-04`) immediately; execute frontend tasks (`T-05`–`T-07`) after `T-02` sign-off, then submit for Planner Code Review (`T-08`) and UI/UX Post-Build Review (`T-09`).
- **After `T-08` & `T-09` Pass → QA (`Roles/QA/`):** Execute `T-10` (`qa-reports/CR-002-report.md`) verifying `AC-1`–`AC-8`.
