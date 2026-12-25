# UI/UX Design Spec: CR-002 - Project Modal UX Enhancements, Auto-Calculated Progress, Date Ranges & Design System Alerts

## Metadata
- **Source CR:** `Change Requests/CR-002.md`
- **Source Plan:** `plans/CR-002-plan.md` *(Tasks: `T-01`, informing `T-05`, `T-06`, `T-07`)*
- **Date:** `2026-12-23`
- **Scope Type:** `Redesign` *(New/Edit Project Modal & Application-Wide Alerts; preserves App Shell, Workspace Toolbar, and Gantt Timeline from `CR-001`)*
- **Status:** `Ready for Feasibility Check`
- **Docs Loaded:** `foundations/colors.md`, `foundations/typography.md`, `foundations/spacing.md`, `components/form-inputs.md`, `components/alerts.md`, `components/buttons.md`, `designs/CR-001-design.md`

---

## Purpose & AC Traceability
- **Purpose:** Eliminate scroll jumps during lifecycle phase/milestone edits in the Project modal, replace manual project-level `% Progress` with a live borderless read-only roll-up from lifecycle phases, consolidate Planned and optional Actual dates into `Style — Outlined` Date Range controls, apply `Style — Outlined` styling consistently across the Project modal, and standardize all application notifications to the design system `Alerts` specification.
- **Covers ACs:** `AC-1, AC-2, AC-4, AC-5, AC-6, AC-7` *(and preserves Client manual edits for `AC-8`)*

### Client Manual Edits Preserved (`AC-8`)
The following existing CSS rules in `static/styles/app.css` MUST remain untouched during `CR-002`:
- `.project-title-btn { color: var(--color-brand-primary); }`
- `.tier-cell.fy-boundary { border-left: 0px solid var(--color-border-strong); }`
- `.grid-column-line.fy-boundary { background: #FFFFFF; /* var(--color-border-strong); */ }`

---

## Layout & Hierarchy

### 1. New & Edit Project Modal (`720px` Right Slide-Over — `Style — Outlined`)
Preserves the `720px` slide-over drawer geometry (`64px` header, scrollable `.modal-body` `#project-form`, `72px` sticky footer) from `CR-001-design.md` while upgrading all form controls inside `.modal-body` to **`Style — Outlined`** (`Roles/UIUX/components/form-inputs.md`). **Zero `Style — Filled` inputs are permitted inside the Project modal.**

- **Section 1 — Project Details (`2-column grid`, `grid-template-columns: 1fr 1fr; gap: 20px 16px;`):**
  - Row 1: `Project Code *` (`Text Field`) | `Project Name *` (`Text Field`)
  - Row 2: `Technology *` (`Dropdown — Single Selection`) | `SBU *` (`Dropdown — Single Selection`)
  - Row 3: `Client Engagement *` (`Text Field` + managed autocomplete & inline `+ Create "{name}"`) | `Charging Type *` (`Dropdown — Single Selection`)
  - Row 4: `Project Owner / PM *` (`Text Field`) | `Status *` (`Dropdown — Single Selection`)
  - Row 5: `RAG Health *` (`Dropdown — Single Selection`) | **`Project % Progress` (`Read-Only` Variant — borderless, auto-calculated)**
  - Row 6: **`Planned Date Range *`** (`Date Range`, required) | **`Actual Date Range`** (`Date Range`, optional)
  - Row 7 (`form-span-2`): `Remarks / Notes` (`Text Area`, `min-height: 84px`)
- **Conditional Modal Banner Alert (between Section 1 & Section 2):**
  - Full-width (`100%`) **Information Banner Alert** (`alerts.md`) shown when any phase's Planned Date Range extends outside the parent project's Planned Date Range: *"Parent project planned dates will automatically expand to encompass all lifecycle phase dates when saved."*
  - On failed save / `409 Conflict`, full-width **Error Banner Alert** (`alerts.md`) renders at the top of `#project-form`.
- **Section 2 — Lifecycle Phases (`gap: 12px` vertical list of `.phase-card` containers):**
  - Header: `Lifecycle Phases` + active template Subtle Label (`Standard SDLC` / `AI Lifecycle`) + right-aligned `+ Add Custom Phase` (`Outline`, Small `32px`).
  - Each `.phase-card` (`#F9FAFB` bg, `1px solid #EFEFEF`, `border-radius: 4px`, `padding: 16px 12px 12px`, `gap: 14px`):
    - **Top Row (`display: flex; align-items: flex-start; gap: 8px;`):**
      - Order pill (`#1`..`#N`, `margin-top: 10px`)
      - `Phase Name *` (`Style — Outlined` Text Field, `flex: 1`)
      - `Status *` (`Style — Outlined` Dropdown, `width: 148px`)
      - `% Progress` (`Style — Outlined` **Percentage Input** with right-aligned `%` suffix, `width: 96px`)
      - Action cluster (`margin-top: 6px`): Reorder Up (`ChevronUp16Regular`), Reorder Down (`ChevronDown16Regular`), Remove (`Delete16Regular`).
    - **Bottom Row (`grid-template-columns: 1fr 1fr; gap: 12px;`):**
      - **`Planned Date Range *`** (`Style — Outlined` Date Range, required)
      - **`Actual Date Range`** (`Style — Outlined` Date Range, optional)
- **Section 3 — Milestones (`gap: 10px` vertical list of `.milestone-card` rows):**
  - Header: `Milestones` + right-aligned `+ Add Milestone` (`Outline`, Small `32px`).
  - Each `.milestone-card` (`grid-template-columns: 1.4fr 1fr 1fr auto auto; gap: 10px; align-items: center;`):
    - `Milestone Name *` (`Style — Outlined` Text Field)
    - `Target Date *` (`Style — Outlined` Date Picker)
    - `Actual Date` (`Style — Outlined` Date Picker, optional)
    - **`Done` Checkbox** (`form-inputs.md` Selection Control: `18px × 18px` box, `36px` circular hover/focus/pressed halo)
    - Remove (`Delete16Regular` icon button).

### 2. Consolidated Planned & Optional Actual Date Range Control (`FR-4`)
- **Trigger Field (`Style — Outlined` Date Range):**
  - Height: `44px`, `#FFFFFF` background, `border: 1px solid #A8A8A8`, `border-radius: 4px`, `padding: 0 38px 0 12px`.
  - Notched floating label (`Planned Date Range *` or `Actual Date Range`) sits resting inside when empty and notches onto the top border (`#FFFFFF` mask, `padding: 0 4px`) when focused or populated.
  - Trailing `18px` Fluent UI Calendar icon (`CalendarLtr18Regular`, `#333333`, `right: 12px`; `#C0C0C0` when disabled).
  - **Display Format:**
    - Empty *(Actual only)*: blank input, resting floating label.
    - Complete: `MM/DD/YYYY – MM/DD/YYYY` (e.g., `10/01/2026 – 03/31/2027`).
    - Ongoing *(Actual only, `actualStartDate` set & `actualEndDate` empty)*: `MM/DD/YYYY – Ongoing` (e.g., `10/05/2026 – Ongoing`).
  - Supporting text (`4px` below container, `12px` `#5C5C5C`): `MM/DD/YYYY – MM/DD/YYYY` (Planned) or `Optional · Leave end blank for Ongoing` (Actual). Replaced by `#B00020` error message when invalid.
- **Date Range Popover (`width: 296px`, `#FFFFFF` surface, `1px solid #EFEFEF`, `border-radius: 4px`, `box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14)`, `padding: 16px`, `z-index: 300`):**
  - **Smart Positioning (Anti-Clipping):** Measures trigger `getBoundingClientRect()` against `#project-form` and viewport bounds. Opens downward by default (`top: calc(100% + 4px)`); automatically **flips upward** (`bottom: calc(100% + 4px)`) when `< 220px` vertical space remains below the trigger so bottom phase cards are never clipped.
  - **Popover Body (`display: flex; flex-direction: column; gap: 12px;`):**
    - `Start Date` (`*` for Planned) — native `<input type="date">` inside `Style — Outlined` wrapper (`44px` height).
    - `End Date` (`*` for Planned; `End Date (Optional — blank = Ongoing)` for Actual) — native `<input type="date">` inside `Style — Outlined` wrapper.
    - Live validation message (`#B00020`, `12px`, `role="alert"`) if `End Date < Start Date` or if Planned range is missing either date.
  - **Popover Footer (`display: flex; align-items: center; justify-content: space-between; margin-top: 4px;` — `Small` `32px` Rounded buttons):**
    - Left *(Actual Date Range only)*: `Clear` (`Label Only` button; resets both dates to `null`, updates display to empty, closes popover).
    - Right (`gap: 8px`): `Cancel` (`Outline`) + `Apply` (`Primary`, disabled while popover has an invalid range).

### 3. Standardized Application-Wide Alerts (`Roles/UIUX/components/alerts.md`)

#### Toaster Alert Placement Decision: **Top-Right (`top: 76px; right: 24px`)**
- **Decision:** Fixed **Top-Right** stack (`position: fixed; top: 76px; right: 24px; z-index: 600; width: 380px; max-width: calc(100vw - 32px); display: flex; flex-direction: column; gap: 8px;`).
- **Justification (Top-Right vs. Bottom-Right):**
  1. **Zero Footer Collision:** Bottom-right directly overlaps the sticky `32px` **Gantt Legend Footer** and the right-aligned action buttons (`Cancel`, `Save Changes`, `Create Project`, `Import Projects`) inside the `720px` right-anchored Project Drawer and Excel Import Modal.
  2. **Proximity to Action Triggers:** Primary workspace actions (`New Project`, `Import Excel`, `Export Excel`) and the Role Switcher sit in the upper-right region; placing Toasters `12px` below the `64px` Global Header keeps feedback immediately within the user's gaze without blocking timeline rows.
  3. **Stack Cap:** Up to 3 concurrent alerts stacked vertically (newest on top); excess oldest timed alerts auto-dismiss cleanly.

#### Toaster & Banner Alert Structure (`alerts.md`)
- **Shared Card Surface:** `#FFFFFF` background, `1px solid #EFEFEF` border (top, right, bottom), **`4px solid {accentColor}`** left accent bar, `border-radius: 4px`, `box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08)`, `padding: 16px 24px`.
- **Leading Status Badge:** `24px × 24px` circle (`border-radius: 9999px`) filled with `{accentColor}`:
  - **Success:** `#18A86C` fill + `#1C1C1C` checkmark (`✓`)
  - **Warning:** `#F1A425` fill + `#1C1C1C` exclamation (`!`)
  - **Information:** `#5236AB` fill + `#FFFFFF` lowercase `i`
  - **Error:** `#B00020` fill + `#FFFFFF` cross (`×`)
- **Text & Dismiss:** Optional `16px` SemiBold `#333333` heading + `14px` Regular `#333333` body message + top-right `16px` `#1C1C1C` `×` dismiss button (`aria-label="Dismiss alert"`).
- **Persistence:**
  - **Toaster Alerts:** Default to **Timed (`5000ms`)**. Hovering (`mouseenter`) or focusing (`focusin`) any element inside the toaster pauses the countdown timer; leaving (`mouseleave` + `focusout`) resumes the remaining duration. Clicking `×` dismisses immediately.
  - **Banner Alerts:** Full-width (`width: 100%`), **Sticky** inside their parent modal/container while the condition remains active (e.g., auto-expand notice or form/import validation summary).

#### Alert Trigger Mapping Matrix
| Trigger / Workflow | Placement | Semantic Variant | Persistence | Sample Copy |
|---|---|---|---|---|
| Project Created / Updated / Deleted | Toaster (Top-Right) | `Success` (`#18A86C`) | Timed (`5000ms`) | *"Created project PMO-2027-001."* |
| Project Form Save Validation / `409` Duplicate Code | Banner (Top of Drawer) | `Error` (`#B00020`) | Sticky (until fixed) | *"Please fix the highlighted errors before saving."* / *"Project Code 'X' already exists."* |
| Phase Planned Dates Exceed Parent Span | Banner (Above Phases) | `Information` (`#5236AB`) | Sticky (conditional) | *"Parent project planned dates will automatically expand to encompass all lifecycle phase dates when saved."* |
| Excel Export Success (Admin & Viewer) | Toaster (Top-Right) | `Success` (`#18A86C`) | Timed (`5000ms`) | *"Excel export downloaded."* |
| Excel Export Empty (`0` projects / `EMPTY_EXPORT`) | Toaster (Top-Right) | `Warning` (`#F1A425`) | Timed (`5000ms`) | *"No projects available to export for the selected view. Adjust your filters or add projects first."* |
| Excel Export / Template Download Error | Toaster (Top-Right) | `Error` (`#B00020`) | Timed (`5000ms`) | *"Failed to download Excel file. Please try again."* |
| Excel Import Success | Toaster (Top-Right) | `Success` (`#18A86C`) | Timed (`5000ms`) | *"Import complete: {created} created, {updated} updated, {engagementsCreated} new engagement(s)."* |
| Excel Import Schema (`400`) or Row Errors (`422`) | Banner (Inside Import Modal) | `Error` (`#B00020`) | Sticky (until resolved) | *"Import blocked: {N} validation error(s) found. Existing data was not modified."* |
| Viewer `403 Forbidden` / Network `500` API Error | Toaster (Top-Right) | `Error` (`#B00020`) | Timed (`5000ms`) | *"You do not have permission to perform this action in Viewer / Executive mode."* |

### 4. Scroll Preservation UX (`FR-1`, `AC-1`)
- **Structural Mutations (Add Phase, Reorder Phase Up/Down, Remove Phase, Add/Remove Milestone, Date Range Apply, Tech Switch):** Capture `const savedScrollTop = formEl.scrollTop` immediately before `render()` and restore `formEl.scrollTop = savedScrollTop` synchronously after DOM injection (with a `requestAnimationFrame` guard). Never reset scroll to `0`.
- **Live Phase `% Progress` Typing:** Attach an `input` listener to `.ph-pct` inputs that recalculates `Math.round(sum / count)` and updates ONLY the read-only `#project-progress-value` text node in-place — **no `render()` call**, preserving both scroll position and keyboard cursor focus.
- **Failed Submit Exception:** Only when clicking `Create Project` / `Save Changes` fails validation does the modal smoothly scroll (`scrollIntoView({ behavior: 'smooth', block: 'center' })`) to the first invalid field (or top Error Banner) and focus it.

---

## Components & Tokens

| Component | Design System Ref | Fluent Icon / Tokens | Label / Content | Purpose |
|---|---|---|---|---|
| Outlined Text / Select / Textarea | `components/form-inputs.md` | `#FFFFFF` bg, `1px #A8A8A8` default, `1px #1C1C1C` hover, `2px #5236AB` focus, `1px #B00020` error, `44px` height | Notched floating label (`12px`, `#FFFFFF` mask) | Consistent `Style — Outlined` modal data entry |
| Read-Only `% Progress` | `components/form-inputs.md` | Borderless, `transparent` bg, `#5C5C5C` `12px` label, `#333333` `16px` SemiBold value | `"Project % Progress"` → `"{avg} %"` | Displays live auto-calculated phase roll-up (`0 %` if 0 phases) |
| Phase Percentage Input | `components/form-inputs.md` | `Style — Outlined`, `44px` height, trailing `%` (`#333333`) | `"% Progress"` (`0–100`) | Captures individual phase progress feeding roll-up |
| Date Range Input & Popover | `components/form-inputs.md` | `CalendarLtr18Regular` (`18px`, `#333333`), `Style — Outlined`, `#FFFFFF` popover | `MM/DD/YYYY – MM/DD/YYYY` / `MM/DD/YYYY – Ongoing` | Consolidates Project & Phase Planned/Actual date pairs |
| Milestone Checkbox | `components/form-inputs.md` | `18px × 18px`, `border-radius: 2px`, `#5236AB` checked, `36px` circular halo | `"Done"` | Marks milestone completed with design-system state halos |
| Toaster Alert | `components/alerts.md` | `#FFFFFF` card, `4px` left bar (`#18A86C`/`#F1A425`/`#5236AB`/`#B00020`), `24px` circle badge, `Dismiss16Regular` (`#1C1C1C`) | Concise action outcome message | Transient (`5000ms` Timed) top-right feedback with hover/focus pause |
| Banner Alert | `components/alerts.md` | `100%` width, `#FFFFFF` card, `4px` left bar, `24px` circle badge | Auto-expand notice / Validation summary | Persistent container-level modal notices |

---

## User Interactions & Flow

| Trigger / Action | Expected UI Result |
|---|---|
| Scroll mid-way down Project modal → Click `+ Add Custom Phase`, Up/Down, Remove, or `+ Add Milestone` | DOM updates while `#project-form.scrollTop` stays anchored at the exact prior scroll offset (zero jump to top). |
| Type into any Phase `% Progress` input | Read-only Project `% Progress` updates live (`Math.round(avg)`) in-place without losing input focus or scroll position. |
| Remove all Lifecycle Phases (`0` phases) | Read-only Project `% Progress` immediately displays `0 %` (`Average of 0 lifecycle phases`) without error. |
| Click `Planned Date Range *` or `Actual Date Range` trigger | Opens `296px` Date Range popover (flipping upward if near bottom edge) and moves focus to `Start Date`. |
| Set `Actual Date Range` Start Date only + click `Apply` | Closes popover, displays `MM/DD/YYYY – Ongoing`, stores `{ actualStartDate: "YYYY-MM-DD", actualEndDate: null }`. |
| Click `Clear` inside `Actual Date Range` popover | Clears both `actualStartDate` and `actualEndDate` to `null`, closes popover, restores resting `Actual Date Range` floating label. |
| Submit Project modal with invalid fields | Keeps modal open, preserves all inputs, displays inline `#B00020` errors + top Error Banner Alert, smoothly scrolls to and focuses first invalid field. |
| Trigger any CRUD / Excel Export / Import / `403` action | Renders standardized Toaster Alert in top-right stack (`5000ms` Timed); hovering or focusing pauses timer; clicking `×` dismisses immediately. |

---

## Validation & Error Handling

| Condition | UI Feedback / Message | Placement |
|---|---|---|
| Phase `% Progress` empty, `< 0`, or `> 100` | `"Enter a value between 0 and 100."` | Inline `#B00020` below phase `% Progress` (`aria-invalid="true"`); blocks submit without crashing live average |
| Planned Date Range missing Start or End | `"Both Start Date and End Date are required."` | Inline `#B00020` inside popover & below Planned Date Range field |
| Planned or Actual Date Range `End Date < Start Date` | `"End date cannot be earlier than start date."` | Inline `#B00020` inside popover (disables `Apply`) & below Date Range field on submit |
| Actual Date Range has End Date without Start Date | `"Start Date is required when End Date is set."` | Inline `#B00020` inside popover (disables `Apply`) |
| Duplicate `Project Code` (`409`) or server `400` | Server message + `"Please review the highlighted fields."` | Full-width Error Banner Alert at top of `#project-form` + inline `#B00020` beneath `Project Code` |
| Empty Excel Export (`0` matching projects) | `"No projects available to export for the selected view. Adjust your filters or add projects first."` | Warning Toaster Alert (`#F1A425` left bar, `role="alert"`) top-right |

---

## Component States
- **Loading:** Primary submit button displays `"Saving..."` and `disabled`; form inputs remain read-locked during submission without clearing state.
- **Empty:** Optional `Actual Date Range` renders clean resting floating label when both dates are `null`; `0` phases renders `0 %` in read-only `% Progress` and `"No phases added."` muted copy.
- **Disabled:** Outlined inputs use `1px solid #C0C0C0` border, `#C0C0C0` label/value/icon, `cursor: not-allowed`; `Apply` button in Date Range popover disables while range validation fails; Phase Up/Down buttons disable at list boundaries.
- **Read-Only (`Viewer / Executive`):** Project Detail Drawer renders borderless definition pairs (including auto-calculated `{avg} %` and inline `MM/DD/YYYY – MM/DD/YYYY` / `MM/DD/YYYY – Ongoing` dates with no calendar icons). Viewer still receives standardized Alerts on Excel Export, Empty Export warnings, and any `403` errors.

---

## Accessibility (WCAG 2.1 AA)
- **Keyboard & Focus:**
  - Every `Style — Outlined` control pairs `<label for="{id}">` with its input (`2px solid #5236AB` focus border).
  - Date Range triggers are keyboard-focusable (`Enter`/`Space` opens popover; `Escape` closes popover and returns focus to trigger without closing the parent drawer).
  - Milestone `Done` uses native `<input type="checkbox">` with visible focus halo.
  - Toaster `×` button is keyboard-focusable; focusing any element inside a Timed Toaster pauses auto-dismiss.
- **ARIA & Screen Reader:**
  - Error messages connect via `aria-describedby` + `aria-invalid="true"`.
  - Read-only Project `% Progress` uses `aria-live="polite"` on its value region so screen readers announce updated averages when phases change.
  - **Error** and **Warning** Alerts use `role="alert"` (`aria-live="assertive"`); **Success** and **Information** Alerts use `role="status"` (`aria-live="polite"`). Dismiss buttons use `aria-label="Dismiss alert"`.
- **Contrast:**
  - `#333333` text on `#FFFFFF` (`12.6:1`); `#5C5C5C` floating/supporting labels on `#FFFFFF` (`6.7:1`); `#B00020` error text on `#FFFFFF` (`7.3:1`); `#1C1C1C` glyph on `#F1A425` Warning badge (`9.1:1`) and `#18A86C` Success badge (`5.8:1`); `#FFFFFF` glyph on `#5236AB` Info badge (`7.9:1`) and `#B00020` Error badge (`7.3:1`) — all exceed WCAG AA.

---

## Responsive Behavior
- **Desktop (`>= 992px`):** `720px` slide-over drawer; 2-column Project Details grid; 2-column Phase Date Range row; Top-Right Toaster stack `380px` wide at `top: 76px; right: 24px`.
- **Tablet (`768px – 991px`):** Drawer `min(640px, 92vw)`; 2-column Project Details and Phase Date Range grids retained; Date Range popover clamps horizontally within viewport.
- **Mobile (`< 576px`):** Full-screen drawer (`100vw × 100vh`); Project Details, Phase top row, Phase Date Ranges, and Milestone rows stack cleanly into `1fr` single-column layout; Toaster stack spans `left: 16px; right: 16px; width: auto; top: 72px;`; Date Range popover fits `min(296px, calc(100vw - 32px))`.

---

## Open Questions / Conflicts
None. *(Toaster placement — Top-Right — is resolved and justified above; all tokens align strictly with `form-inputs.md` and `alerts.md`.)*

---

## Handoff
- **Next Role:** **Planner Agent** *(Feasibility check — Task `T-02` — before Developer execution of `T-05`, `T-06`, `T-07`)*
