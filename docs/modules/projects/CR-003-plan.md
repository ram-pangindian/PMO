# Implementation Plan: CR-003 - Date Range Calendar Picker, Minimalist Alerts, Phase Alignment & Modal Refinements

## Metadata
- **Source CR:** `Change Requests/CR-003.md`
- **Date:** `2026-12-23`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`
- **Files Inspected:** `Change Requests/CR-003.md`, `requirements.md`, `decisions.md`, `Roles/UIUX/components/form-inputs.md`, `Roles/UIUX/components/alerts.md`, `static/js/alerts.js`, `static/js/dateRange.js`, `static/js/modals.js`, `static/styles/app.css`, `app/schemas.py`, `tests/test_projects_api.py`

## Summary & Scope Boundaries
- **Objective:** Upgrade the application to minimalist message-only Alerts (Pattern #3), replace the dual native-date Date Range popover with a `#FFFFFF` visual calendar-grid Date Range picker (`< MMM ▾ >`, `< YYYY ▾ >`, `S M T W T F S`, `#5236AB` endpoints, `#E6E3F3` range band, `Cancel`/`Set`/`Clear`) with `12px`-inset captions (no `"Optional"` text), enforce whole-integer `0–100` validation with immediate `#B00020` error visuals on phase `% Progress`, hide Actual Date Range in New Project mode, remove `Project % Progress` from New/Edit Project modals, and align Lifecycle Phase Date Range rows between `Phase Name` and `% Progress`.
- **Out of Scope:** Changing backend `% Progress` auto-calculation (`ADR-007`), replacing Milestone single-date inputs with custom calendar popovers, or modifying Gantt timeline layout, Fiscal Year rules, filtering/grouping, or Excel `.xlsx` schema.

## Client Manual Edits to Preserve (`AC-8`)
All prior Client manual edits MUST remain intact:
1. `static/styles/app.css`: `.project-title-btn { color: var(--color-brand-primary); }`
2. `static/styles/app.css`: `.tier-cell.fy-boundary { border-left: 0px solid var(--color-border-strong); }`
3. `static/styles/app.css`: `.grid-column-line.fy-boundary { background: #FFFFFF; /* var(--color-border-strong); */ }`
4. `app/domain.py`: Alphabetical `SBUS` order and Client-edited `STANDARD_SDLC_PHASES` labels (`"Build"`, `"UAT"`, `"Hypercare"`).

## Technical Assumptions & Ambiguities

| Item | Recommended Interpretation | Escalate to BA? |
|---|---|---|
| Detecting pasted non-integers (`1.3`, `abc`) in Phase `% Progress` (`FR-3`) | Use `type="text" inputmode="numeric"` (instead of `type="number"`, which swallows non-numeric paste into `""` in Chromium) with keystroke filtering blocking `.`, `,`, `-`, `+`, `e`, `E` plus live + submit regex check `/^\d+$/` and `0 <= n <= 100`. This guarantees pasted `1.3` or `abc` stays visible and immediately triggers `#B00020` error styling. | `No` |
| Lifecycle Phase uniform alignment (`FR-6`) | Structure `.phase-card` on desktop/tablet (`>= 768px`) as a 3-column CSS Grid (`32px 1fr 88px; column-gap: 8px;`): col 1 = `#N` order badge, col 2 = `[Phase Name | Status | % Progress]` (row 1) and `[Date Range(s)]` (row 2), col 3 = `[Up | Down | Delete]`. Collapses cleanly to stacked `1fr` on mobile (`< 576px`). | `No` |
| Calendar Year dropdown bounds (`FR-2`) | Populate `YYYY ▾` dynamically covering `min(currentYear - 5, selectedStartYear - 1)` through `max(currentYear + 5, selectedEndYear + 1)` so historical and multi-year future projects are always selectable. | `No` |
| Single-click Ongoing vs. two-click Range in Calendar (`FR-2`) | On required **Planned Date Range**: `Set` is disabled until both `draftStart` and `draftEnd` are selected (clicking a single date twice sets a 1-day range `Start == End`). On optional **Actual Date Range**: clicking 1 date sets `draftStart` (`draftEnd = ''`, displaying Ongoing preview) and enables `Set`; clicking a second date `>= draftStart` completes the range; clicking a date `< draftStart` restarts `draftStart` to that earlier date. | `No` |

## Architecture Overview
No backend architectural changes or new external dependencies are required (`ADR-006`, `ADR-007` unchanged). All updates are localized to the modular Vanilla ES frontend (`static/js/`, `static/styles/app.css`) plus 1 backend Pydantic validation test:
1. **Alerts (`static/js/alerts.js`, `static/styles/app.css`):** Simplify `renderBannerAlert()` and `showToasterAlert()` to Configuration #3 (`Alert without a heading or badge`), preserving white card surface, `4px` semantic left bar, `×` dismiss, `5000ms` Timed hover/focus pause, and ARIA live regions.
2. **Date Range Calendar Picker (`static/js/dateRange.js`, `static/styles/app.css`):** Replace the 2-input popover body with a self-contained UTC calendar-grid renderer featuring Month/Year `< ▾ >` controls, `S M T W T F S` weekday headers, `#5236AB` circular endpoints, continuous `#E6E3F3` in-range highlight bands, smart upward/downward flip, arrow-key navigation, `Escape` → `Cancel`, and `Cancel` / `Set` (+ `Clear` on optional Actual Date Range).
3. **Project Modal (`static/js/modals.js`, `static/styles/app.css`):** Remove `Project % Progress` from New/Edit Project Details, hide Actual Date Range in New Project mode (Project & Phases), enforce whole-integer `0–100` phase `% Progress` validation with live + submit `#B00020` visuals, align Phase Date Ranges in the middle grid track (`Phase Name` ↔ `% Progress`), add `padding: 0 12px` to `.outlined-helper`, and remove `"Optional"` from Actual Date Range captions.

### Interface & Data Contracts
- **REST API & DB Schema:** Unchanged. `POST /api/projects` from New Project sends `actualStartDate: null, actualEndDate: null` on project and phases; `PhaseIn.progressPercent: int = Field(default=0, ge=0, le=100)` continues rejecting non-integer/out-of-range values with HTTP `400`.
- **Date Range Serialization:** Unchanged (`MM/DD/YYYY – MM/DD/YYYY` or `MM/DD/YYYY – Ongoing` in UI; ISO `YYYY-MM-DD` / `null` in API).

### Architecture Decisions *(sync to `decisions.md`)*
None *(existing `ADR-006` and `ADR-007` cover this CR cleanly).*

## Dependencies
- **External:** None.
- **Internal:** Updated `Roles/UIUX/components/form-inputs.md`, `Roles/UIUX/components/alerts.md`, `static/js/alerts.js`, `static/js/dateRange.js`, `static/js/modals.js`, `static/styles/app.css`.

## Task Breakdown

### Milestone 1: UI/UX Design & Feasibility Gate

#### T-01: Produce UI/UX Design Specification for CR-003
- **Owner:** `UI/UX Designer`
- **Depends On:** `None`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7`
- **Target Files:**
  - Create: `designs/CR-003-design.md`
- **Objective:** Specify exact visual layout, tokens, states, and accessibility for:
  1. Pattern #3 Message-Only Toaster & Banner Alerts (no heading, no circular badge).
  2. Visual `#FFFFFF` Date Range Calendar Popover (`< MMM ▾ >`, `< YYYY ▾ >`, `S M T W T F S`, `#5236AB` endpoint circles + outer active ring, `#E6E3F3` continuous in-range band, `Cancel` Outlined / `Set` Primary + `Clear` for optional Actual Date Range).
  3. `12px`-inset supporting/error captions (`.outlined-helper`) and Actual Date Range caption copy without `"Optional"`.
  4. Phase `% Progress` `#B00020` error state visual (`"Enter a whole number from 0 to 100."`).
  5. Streamlined New Project (Planned Date Ranges only, no `Project % Progress`) vs. Edit Project (Planned + Actual Date Ranges, no `Project % Progress`) Project Details grid.
  6. Uniform 3-track Lifecycle Phase card alignment (`Phase Name` left edge ↔ `% Progress` right edge on `>= 768px`, stacking on `< 576px`).
- **Completion / Verification Criteria:**
  - [ ] Aligns 100% with updated `form-inputs.md` and `alerts.md` (Pattern #3).
  - [ ] Status set to `Ready for Feasibility Check`.
- **Complexity:** `Medium`

#### T-02: Planner UI/UX Feasibility Check Gate
- **Owner:** `Planner`
- **Depends On:** `T-01`
- **Covers ACs:** `Tech Enabler`
- **Target Files:**
  - Inspect: `designs/CR-003-design.md`
- **Objective:** Confirm Vanilla ES Module + CSS feasibility of the calendar grid popover, 3-track phase alignment, and zero scope creep before `T-03`–`T-05` begin.
- **Completion / Verification Criteria:**
  - [ ] Feasibility verdict `PASS` issued to unblock `T-03`–`T-05`.
- **Complexity:** `Low`

---

### Milestone 2: Frontend Implementation & Backend Validation Test

#### T-03: Message-Only Alerts Refactor (Pattern #3)
- **Owner:** `Developer`
- **Depends On:** `T-02`
- **Covers ACs:** `AC-1`
- **Target Files:**
  - Modify: `static/js/alerts.js`, `static/styles/app.css`
- **Objective:** Remove circular status badges and heading elements from both `showToasterAlert()` and `renderBannerAlert()` so every Toaster and Banner Alert renders Pattern #3 (`#FFFFFF` card, `1px solid #EFEFEF` border, `4px` semantic left accent bar, concise message only, and `×` dismiss on Toasters) while keeping Timed `5000ms` hover/focus pause and ARIA live regions intact.
- **Completion / Verification Criteria:**
  - [ ] Zero circular status badges or headings render on any Toaster or Banner Alert.
  - [ ] Hover/focus timer pause and `×` dismiss continue working cleanly.
- **Complexity:** `Low`

#### T-04: Visual Calendar-Grid Date Range Picker & `12px`-Inset Captions
- **Owner:** `Developer`
- **Depends On:** `T-02`
- **Covers ACs:** `AC-2, AC-3`
- **Target Files:**
  - Modify: `static/js/dateRange.js`, `static/styles/app.css`
- **Objective:**
  - Upgrade `.date-range-popover` in `static/js/dateRange.js` to the `#FFFFFF` calendar-grid picker: dual inline Month (`< MMM ▾ >`) and Year (`< YYYY ▾ >`) navigation, `S M T W T F S` weekday row, clickable day grid (`role="grid"`) with `#5236AB` circular Start/End endpoints (+ active outer ring) and continuous `#E6E3F3` in-range highlight band, reverse-click handling, single-click Ongoing support on optional Actual Date Range, right-aligned `Cancel` (`Outline`) and `Set` (`Primary`, commits only on click) + `Clear` (optional Actual Date Range), smart upward/downward flip, arrow-key navigation, and `Escape` → `Cancel` without closing parent drawer.
  - Add `padding: 0 12px` to `.outlined-helper` in `static/styles/app.css` so all supporting text and error captions align vertically with the notched Floating Label and input value.
  - Remove `"Optional"` from all Actual Date Range captions (use `"Leave end blank for Ongoing"` or `"MM/DD/YYYY – MM/DD/YYYY"`).
- **Completion / Verification Criteria:**
  - [ ] Clicking `Cancel` or pressing `Escape` discards uncommitted date clicks; clicking `Set` commits the range.
  - [ ] Single-click + `Set` on Actual Date Range produces `MM/DD/YYYY – Ongoing`; `Clear` resets to empty.
  - [ ] All `.outlined-helper` captions are inset `12px` horizontally and contain no `"Optional"` text.
- **Complexity:** `High`

#### T-05: Project Modal Streamlining, Whole-Integer `% Progress` Validation & Phase Alignment
- **Owner:** `Developer`
- **Depends On:** `T-02, T-03, T-04`
- **Covers ACs:** `AC-4, AC-5, AC-6, AC-7, AC-8`
- **Target Files:**
  - Modify: `static/js/modals.js`, `static/styles/app.css`
- **Objective:**
  1. **Remove `Project % Progress` (`AC-6`):** Remove the `.outlined-readonly` `Project % Progress` block and `updateLiveProgressDisplay()` from New/Edit Project modals (keeping Gantt chart & Viewer Read-Only Detail view untouched).
  2. **Conditional Actual Date Range (`AC-5`):** Render Actual Date Range on Project Details and Lifecycle Phase cards **only when `isEdit === true`** (in New Project mode, render Planned Date Range only and submit `actualStartDate: null, actualEndDate: null`).
  3. **Whole-Integer `0–100` Phase `% Progress` (`AC-4`):** Use `type="text" inputmode="numeric"` on `.ph-pct`, block `.`, `,`, `-`, `+`, `e`, `E` on `keydown`, and validate `/^\d+$/` + `0 <= n <= 100` both live on `input` (toggling `.has-error` + `"Enter a whole number from 0 to 100."` in place without losing focus/scroll) and on Save.
  4. **Uniform Lifecycle Phase Alignment (`AC-7`):** Apply a 3-track CSS Grid (`32px 1fr 88px; column-gap: 8px;`) to `.phase-card` on `>= 768px` so Row 2 Date Range(s) sit in column 2, aligning left edge with `Phase Name` and right edge with `% Progress` (collapsing cleanly on `< 576px`).
  5. **Preserve Scroll & Manual Edits (`AC-8`):** Retain `savedScrollTop` restoration across phase/milestone edits and keep all 3 Client manual CSS edits in `static/styles/app.css` untouched.
- **Completion / Verification Criteria:**
  - [ ] Pasting `1.3`, `-5`, `105`, or `abc` into `.ph-pct` immediately turns the field border & label `#B00020`, shows `"Enter a whole number from 0 to 100."` inset `12px`, and blocks save.
  - [ ] New Project shows Planned Date Ranges only and no `Project % Progress`; Edit Project shows Planned + Actual Date Ranges and no `Project % Progress`.
  - [ ] On `>= 768px`, `Planned Date Range` left edge aligns with `Phase Name`, and `Actual Date Range` (Edit) / `Planned Date Range` (New) right edge aligns with `% Progress`.
- **Complexity:** `High`

#### T-06: Backend Whole-Integer `% Progress` Validation Test & Full Regression
- **Owner:** `Developer`
- **Depends On:** `None`
- **Covers ACs:** `AC-4, AC-8`
- **Target Files:**
  - Modify: `tests/test_projects_api.py`
- **Objective:** Add an API integration test verifying that submitting a non-integer phase `progressPercent` (e.g., `1.3`) or out-of-range value (`-5`, `105`) to `POST/PUT /api/projects` is rejected with HTTP `400`, and run the full `pytest` suite to confirm zero regressions across `CR-001` and `CR-002`.
- **Completion / Verification Criteria:**
  - [ ] Full `pytest` suite passes with zero failures.
- **Complexity:** `Low`

---

### Milestone 3: Reviews & Independent QA Verification Gate

#### T-07: Planner Architecture & Code Review Gate
- **Owner:** `Planner`
- **Depends On:** `T-03, T-04, T-05, T-06`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8`
- **Target Files:**
  - Inspect: `static/js/alerts.js`, `static/js/dateRange.js`, `static/js/modals.js`, `static/styles/app.css`, `tests/test_projects_api.py`
- **Objective:** Verify adherence to `plans/CR-003-plan.md`, zero scope creep, clean calendar/keyboard code, and strict preservation of Client manual edits.
- **Completion / Verification Criteria:**
  - [ ] Review verdict `PASS` issued.
- **Complexity:** `Low`

#### T-08: UI/UX Post-Build Compliance Review Gate
- **Owner:** `UI/UX Designer`
- **Depends On:** `T-05`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7`
- **Target Files:**
  - Create: `designs/CR-003-ui-review.md`
- **Objective:** Verify Pattern #3 alerts, calendar popover visual fidelity, `12px`-inset captions, `#B00020` `% Progress` error state, 3-track phase alignment, responsive layout, and WCAG 2.1 AA accessibility against `designs/CR-003-design.md`.
- **Completion / Verification Criteria:**
  - [ ] `designs/CR-003-ui-review.md` returns `PASS`.
- **Complexity:** `Low`

#### T-09: Independent QA Verification Gate
- **Owner:** `QA`
- **Depends On:** `T-07, T-08`
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8`
- **Target Files:**
  - Create: `qa-reports/CR-003-report.md`
- **Objective:** Independently verify `AC-1`–`AC-8`, run full `pytest` suite, and test live browser calendar interactions, pasted decimal `% Progress`, New vs. Edit modal fields, Phase alignment, Pattern #3 alerts, scroll preservation, and Client manual edits.
- **Completion / Verification Criteria:**
  - [ ] All 8 ACs verified with concrete evidence; zero open `Critical`/`High` defects.
- **Complexity:** `Medium`

## Risks & Rollback
| Risk | Category | Impact | Mitigation |
|---|---|---|---|
| Calendar popover clipping at bottom/right edge of scrollable `.modal-body` | Regression | Med | Measure `getBoundingClientRect()` on open and apply `.flip-up` / `.align-right` classes dynamically. |
| HTML `<input type="number">` swallowing pasted non-numeric strings before JS sees them | Regression | Med | Use `type="text" inputmode="numeric"` on `.ph-pct` with keystroke filter + live `/^\d+$/` validation. |
| Calendar arrow-key / `Escape` events conflicting with global `app.js` `Escape` handler | Regression | Low | Register capture-phase `keydown` listener on active calendar popover with `e.stopPropagation()` on `Escape`. |
| Unintended regression to Client manual CSS edits or `CR-002` scroll preservation | Regression | High | Verify preserved selectors and `savedScrollTop` logic explicitly in `T-07` & `T-09`. |

- **Migration / Rollback Plan:** No DB schema changes. Standard `git revert` cleanly rolls back `CR-003`.

## Verification & AC Traceability
| CR Acceptance Criterion | Covered By Task(s) | Verification Method (Unit / Integration / E2E / UI Review) |
|---|---|---|
| `AC-1` (Message-Only Alerts) | `T-01, T-03, T-07, T-08, T-09` | Browser Verification + UI Review + QA |
| `AC-2` (Visual Date Range Calendar Picker) | `T-01, T-04, T-07, T-08, T-09` | Browser Interaction (`< MMM ▾ >`, `< YYYY ▾ >`, `Set`/`Cancel`/`Clear`, reverse click, Ongoing) + UI Review |
| `AC-3` (Inset Captions & No "Optional" Text) | `T-01, T-04, T-07, T-08, T-09` | CSS/DOM Inspection + UI Review + QA |
| `AC-4` (Phase `% Progress` Whole-Integer & Red Error Visual) | `T-01, T-05, T-06, T-07, T-08, T-09` | API Integration (`400` on `1.3`) + Browser Paste/Keystroke Check + UI Review |
| `AC-5` (Actual Date Range Visibility by Mode) | `T-01, T-05, T-07, T-08, T-09` | Browser Verification (New vs. Edit Project Details & Phases) + QA |
| `AC-6` (Project `% Progress` Removed from New/Edit Modals) | `T-01, T-05, T-07, T-08, T-09` | Browser Verification (New/Edit Modal + Gantt + Viewer Read-Only Detail) |
| `AC-7` (Lifecycle Phase Uniform Alignment) | `T-01, T-05, T-07, T-08, T-09` | Computed Bounding-Box Alignment Check (`>= 768px`) + UI Review |
| `AC-8` (Regression & Manual Edits Preserved) | `T-05, T-06, T-07, T-08, T-09` | Full `pytest` Suite + CSS/Domain Diff Check + Scroll Preservation Check |

### Edge & Failure Cases to Test
- Pasting `1.3`, `50.5`, `-5`, `105`, or `abc` into Phase `% Progress` → immediate `#B00020` border/label + `"Enter a whole number from 0 to 100."`, blocks Save without losing other form values.
- Clicking a second calendar date earlier than the first selected date → cleanly restarts Start Date so `End >= Start` always holds.
- Selecting 1 date in Edit Project Actual Date Range and clicking `Set` → saves `MM/DD/YYYY – Ongoing`; clicking `Clear` resets to empty; clicking `Cancel` or pressing `Escape` discards uncommitted clicks without closing the drawer.
- Switching Month/Year across fiscal year boundaries (e.g., Sep 2026 → Oct 2026) highlights continuous `#E6E3F3` band across month views.
- Creating a new project submits `actualStartDate: null, actualEndDate: null` and computes project `% Progress` on the server from phase `% Progress` values.

## Documentation Updates
- None required *(all ADRs remain valid).*

## Handoff Instructions
- **Ready & `UI/UX Impact: Yes` → UI/UX Designer (`Roles/UIUX/`):** Execute `T-01` (`designs/CR-003-design.md`) and return for Planner Feasibility Check (`T-02`) before `T-03`–`T-05` start.
- **Ready → Developer (`Roles/Developer/`):** May execute `T-06` immediately; execute `T-03`–`T-05` after `T-02` sign-off, then submit for Planner Code Review (`T-07`) and UI/UX Post-Build Review (`T-08`).
- **After `T-07` & `T-08` Pass → QA (`Roles/QA/`):** Execute `T-09` (`qa-reports/CR-003-report.md`) verifying `AC-1`–`AC-8`.
