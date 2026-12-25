# UI/UX Design Spec: CR-003 - Date Range Calendar Picker, Minimalist Alerts, Phase Alignment & Modal Refinements

## Metadata
- **Source CR:** `Change Requests/CR-003.md`
- **Source Plan:** `plans/CR-003-plan.md` *(Tasks: `T-01`, informing `T-03`, `T-04`, `T-05`)*
- **Date:** `2026-12-23`
- **Scope Type:** `Minor Modification` *(Refines Alerts, Date Range Calendar Popover, and New/Edit Project Modal from `CR-002`; preserves App Shell, Workspace Toolbar, Gantt Timeline, and Client manual edits)*
- **Status:** `Ready for Feasibility Check`
- **Docs Loaded:** `foundations/colors.md`, `foundations/typography.md`, `foundations/spacing.md`, `components/form-inputs.md`, `components/alerts.md`, `components/buttons.md`, `designs/CR-002-design.md`

---

## Purpose & AC Traceability
- **Purpose:** Simplify all Toaster and Banner alerts to message-only Pattern #3, replace the dual-input Date Range popover with a `#FFFFFF` visual calendar-grid picker with `12px`-inset captions (no `"Optional"` copy), enforce whole-integer `0–100` validation with immediate `#B00020` visuals on phase `% Progress`, streamline New vs. Edit Project modals (removing `Project % Progress` and hiding Actual Date Range on New Project), and align Lifecycle Phase Date Range fields cleanly between `Phase Name` and `% Progress`.
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7` *(preserves scroll stability and Client manual edits for `AC-8`)*

### Preserved Client Manual Edits (`AC-8`)
The following existing CSS rules in `static/styles/app.css` MUST remain untouched:
- `.project-title-btn { color: var(--color-brand-primary); }`
- `.tier-cell.fy-boundary { border-left: 0px solid var(--color-border-strong); }`
- `.grid-column-line.fy-boundary { background: #FFFFFF; /* var(--color-border-strong); */ }`

---

## Layout & Hierarchy

### 1. Message-Only Alerts — Pattern #3 (`Roles/UIUX/components/alerts.md`)
All **Toaster Alerts** and **Modal Banner Alerts** use Configuration #3 (`Alert without a heading or badge`):
- **Container Surface:** `#FFFFFF`, `border: 1px solid #EFEFEF` (top, right, bottom), **`4px solid {accentColor}`** on the left edge, `border-radius: 4px`, `padding: 16px 24px`.
  - Semantic left accent colors: Success `#18A86C`, Warning `#F1A425`, Information `#5236AB`, Error `#B00020`.
- **Content Anatomy:**
  - **No circular status badge** (`ds-alert-badge` removed from DOM).
  - **No heading text** (`ds-alert-heading` removed from DOM).
  - **Body Message:** `Source Sans Pro` Regular (`400`), `14px`, `#333333`, `line-height: 1.45`, `flex: 1`.
  - **Dismiss Button (Toasters):** Top-right `16px` `×` (`Dismiss16Regular`, `#1C1C1C`, `aria-label="Dismiss alert"`).
- **Placement & Persistence:**
  - **Toaster Alerts:** Fixed Top-Right stack (`top: 76px; right: 24px; width: 380px; max-width: calc(100vw - 32px); z-index: 600;`), `box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08)`, max 3 concurrent, **Timed (`5000ms`)** with pause on `mouseenter`/`focusin` and resume on `mouseleave`/`focusout`.
  - **Banner Alerts:** Full-width (`width: 100%`), `box-shadow: none`, **Sticky** inside Project Modal (auto-expand notice & validation errors) and Excel Import Modal (`400`/`422` errors).

### 2. Visual Date Range Calendar Popover (`Roles/UIUX/components/form-inputs.md`)
Replaces the dual native-date popover on all Project and Lifecycle Phase Date Range controls:
- **Container (`class="date-range-popover"`):** `#FFFFFF` surface (never tinted), `border: 1px solid #EFEFEF`, `border-radius: 4px`, `box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14)`, `width: 312px`, `max-width: calc(100vw - 32px)`, `padding: 16px`, `z-index: 300`.
- **Smart Positioning (Anti-Clipping):** Opens downward by default (`top: calc(100% + 4px)`); measures `trigger.getBoundingClientRect()` and applies `.flip-up` (`bottom: calc(100% + 4px)`) when `< 340px` remains below trigger, and `.align-right` (`right: 0; left: auto;`) when overflowing the right viewport edge.
- **Header Controls (`display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px;`):**
  - **Month Group:** Prev `<` icon button (`ChevronLeft16Regular`, `28px`) | `MMM ▾` uppercase dropdown (`JAN`–`DEC`, `13px` SemiBold `#333333`, `aria-label="Select month"`) | Next `>` icon button (`ChevronRight16Regular`, `28px`).
  - **Year Group:** Prev `<` icon button (`28px`) | `YYYY ▾` dropdown (`13px` SemiBold `#333333`, dynamic range `min(currentYear - 5, selectedStartYear - 1)` through `max(currentYear + 5, selectedEndYear + 1)`, `aria-label="Select year"`) | Next `>` icon button (`28px`).
- **Weekday Row (`display: grid; grid-template-columns: repeat(7, 1fr); margin-bottom: 4px;`):**
  - Single-letter headers: `S`, `M`, `T`, `W`, `T`, `F`, `S` (`12px` SemiBold `#333333`, centered, `height: 28px`).
- **Calendar Day Grid (`role="grid"`, `display: grid; grid-template-columns: repeat(7, 1fr); row-gap: 4px;`):**
  - Each day cell (`height: 36px`, `position: relative`, `display: flex; align-items: center; justify-content: center;`) contains a `32px × 32px` circular button (`border-radius: 9999px`, `13px` Regular `#333333`):
    - **Unselected (Current Month):** `#333333` text on `#FFFFFF`; hover `#F2F1F9` circle (`#5236AB` text).
    - **Adjacent-Month Filler Days:** `#A8A8A8` muted text (clickable to select date directly).
    - **In-Range (Between Start & End):** Full-width `#E6E3F3` band (`height: 32px`, `background: var(--color-brand-primary-100)`, `#333333` text) spanning seamlessly across days and rows with zero horizontal gap.
    - **Start & End Endpoints:** Solid `#5236AB` `32px` circle (`color: #FFFFFF`, `font-weight: 600`), layered above a half-width `#E6E3F3` connector (right half on Start, left half on End when `Start != End`) so the range band meets the circles cleanly.
    - **Active / Focused Endpoint:** Outer `#5236AB` ring (`box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 4px #5236AB`).
- **Live Selection Preview Bar (Optional subtle 1-line status above footer, `12px` `#5C5C5C`):** Shows current uncommitted draft (`10/01/2026 – 03/31/2027`, `10/05/2026 – Ongoing`, or `Select start and end date`).
- **Footer Actions (`display: flex; align-items: center; justify-content: space-between; margin-top: 12px; padding-top: 12px; border-top: 1px solid #EFEFEF;` — `Small` `32px` Rounded buttons):**
  - **Left *(Actual Date Range in Edit mode only)*:** `Clear` (`Label Only` button; clears both dates to empty and closes popover).
  - **Right (`gap: 8px`):**
    - `Cancel` (`Outline`: `#FFFFFF` bg, `1px solid #5236AB`, `#5236AB` text; discards uncommitted clicks and closes).
    - `Set` (`Primary`: `#5236AB` bg, `#FFFFFF` text; commits selection and closes; disabled on Planned Date Range until both Start and End are chosen; enabled on Actual Date Range as soon as 1 date is chosen for `Start – Ongoing` or 2 dates for full range).

### 3. `12px`-Inset Captions & Copy (`form-inputs.md`, `AC-3`)
- `.outlined-helper` uses `padding: 0 12px; margin-top: 4px; font-size: 12px; line-height: 1.3;` so all supporting text (`#5C5C5C`) and error messages (`#B00020`) align vertically with the `12px`-inset notched Floating Label and input text.
- Actual Date Range supporting text removes the word `"Optional"` completely — uses **`"Leave end blank for Ongoing"`** (and Planned Date Range uses **`"MM/DD/YYYY – MM/DD/YYYY"`**).

### 4. Streamlined New vs. Edit Project Modal (`AC-5`, `AC-6`)
- **`Project % Progress` Removed:** Neither New Project nor Edit Project displays `Project % Progress` in Project Details. Individual phase `% Progress` remains editable; auto-calculated project `% Progress` continues displaying on the Gantt chart and Viewer Read-Only Detail view.
- **Project Details 2-Column Grid (`grid-template-columns: 1fr 1fr; gap: 16px;`):**
  - Rows 1–4: `Project Code *` | `Project Name *`, `Technology *` | `SBU *`, `Client Engagement *` | `Charging Type *`, `Project Owner / PM *` | `Status *`
  - **New Project Mode (Row 5):** `RAG Health *` | `Planned Date Range *` *(no Actual Date Range rendered; submits `actualStartDate: null, actualEndDate: null`)*
  - **Edit Project Mode (Rows 5–6):** `RAG Health *` *(col 1)*; Row 6: `Planned Date Range *` | `Actual Date Range`
  - Final Row (`form-span-2`): `Remarks / Notes` (`Text Area`)

### 5. Uniform Lifecycle Phase Card Alignment (`>= 768px`, `AC-7`)
- **3-Track CSS Grid on `.phase-card` (`>= 768px`):**
  ```css
  .phase-card {
    display: grid;
    grid-template-columns: 32px 1fr 88px;
    column-gap: 8px;
    row-gap: 10px;
    align-items: start;
  }
  ```
  - **Column 1 (`32px`, Row 1):** `#N` order badge (`margin-top: 10px`).
  - **Column 2 (`1fr`, Row 1):** Flex row (`display: flex; align-items: flex-start; gap: 8px;`) holding `Phase Name *` (`flex: 1`) | `Status *` (`width: 144px`) | `% Progress` (`width: 98px`).
  - **Column 3 (`88px`, Row 1):** Action cluster (`Up`, `Down`, `Delete` `28px` icon buttons, `gap: 2px`, `margin-top: 8px`).
  - **Column 2 (`1fr`, Row 2):** Date Range container (`grid-column: 2;`):
    - **Edit Mode:** `display: grid; grid-template-columns: 1fr 1fr; gap: 12px;` (`Planned Date Range *` | `Actual Date Range`).
    - **New Mode:** `display: grid; grid-template-columns: 1fr;` (`Planned Date Range *` only).
  - **Guaranteed Pixel Alignment:** Because Row 1 inputs and Row 2 Date Range(s) share the exact `1fr` middle track, `Planned Date Range`'s left edge aligns vertically with `Phase Name`'s left edge (indented past `#N`), and the rightmost Date Range's right edge aligns vertically with `% Progress`'s right edge (inset before Up/Down/Delete).

---

## Components & Tokens

| Component | Design System Ref | Fluent Icon / Tokens | Label / Content | Purpose |
|---|---|---|---|---|
| Message-Only Toaster Alert | `components/alerts.md` (#3) | `#FFFFFF`, `1px #EFEFEF`, `4px` left bar (`#18A86C`/`#F1A425`/`#5236AB`/`#B00020`), `Dismiss16Regular` (`#1C1C1C`) | Body text only (no badge, no heading) | Transient Top-Right (`5000ms` Timed) feedback |
| Message-Only Banner Alert | `components/alerts.md` (#3) | `100%` width, `#FFFFFF`, `1px #EFEFEF`, `4px` left bar | Body text only (no badge, no heading) | Persistent modal-level notices & error summaries |
| Date Range Calendar Popover | `components/form-inputs.md` | `#FFFFFF` surface, `ChevronLeft16Regular`, `ChevronRight16Regular`, `#5236AB` endpoints, `#E6E3F3` range band | `< MMM ▾ >`, `< YYYY ▾ >`, `S M T W T F S`, `Cancel` (`Outline`), `Set` (`Primary`), `Clear` (`Label Only`) | Visual calendar-grid range selection |
| Inset Helper / Error Caption | `components/form-inputs.md` | `padding: 0 12px`, `12px` `#5C5C5C` / `#B00020` | `"MM/DD/YYYY – MM/DD/YYYY"` / `"Leave end blank for Ongoing"` / error text | Vertical alignment with Floating Label & input text |
| Whole-Integer Phase `% Progress` | `components/form-inputs.md` | `type="text" inputmode="numeric"`, trailing `%`, `#B00020` border/label on error | `"% Progress"` (`0–100`) | Rejects decimals (`1.3`) & out-of-range values with immediate red state |

---

## User Interactions & Flow

| Trigger / Action | Expected UI Result |
|---|---|
| Open Date Range Popover | Renders `#FFFFFF` calendar focused on `startDate` month (or current month if empty); applies `.flip-up`/`.align-right` if needed; focuses active day or Month selector. |
| Click 1st date → Click 2nd date `>=` 1st date | 1st click highlights Start circle (`#5236AB`); 2nd click highlights End circle (`#5236AB`) + continuous `#E6E3F3` band across rows and enables `Set`. |
| Click 2nd date `<` 1st date (Reverse click) | Restarts `draftStart` to the newly clicked earlier date (`draftEnd = ''`) so committed range always satisfies `End >= Start`. |
| Click 1 date on Actual Date Range → Click `Set` | Commits `MM/DD/YYYY – Ongoing` (`actualEndDate = null`) and closes popover. |
| Click `Cancel` or press `Escape` in Calendar | Discards uncommitted range clicks, closes popover without closing parent drawer, returns focus to trigger. |
| Type `.` or `-` into Phase `% Progress` | Blocked on `keydown` so decimals/negatives cannot be typed. |
| Paste `1.3`, `-5`, `105`, or `abc` into Phase `% Progress` | Value stays visible, field immediately gets `.has-error` (`#B00020` border, `#B00020` notched label, `12px`-inset `"Enter a whole number from 0 to 100."`), and Save is blocked without scroll jump. |
| Add/Reorder/Remove Phase or Milestone | Preserves `#project-form.scrollTop` identically to `CR-002` (`AC-1`). |

---

## Validation & Error Handling

| Condition | UI Feedback / Message | Placement |
|---|---|---|
| Phase `% Progress` is decimal (`1.3`), negative (`-5`), `> 100`, non-numeric, or blank | `"Enter a whole number from 0 to 100."` | Inline `#B00020` (`padding: 0 12px`) beneath `% Progress` + `#B00020` border & notched label (`aria-invalid="true"`, `role="alert"`) |
| Planned Date Range missing Start or End on Submit | `"Both Planned Start Date and Planned End Date are required."` | Inline `#B00020` (`padding: 0 12px`) beneath Planned Date Range |
| Planned Date Range has only 1 date clicked in calendar | `Set` button remains disabled until End Date is clicked (clicking same date twice selects 1-day range) | Calendar popover footer |
| Form Save Validation Failure / `409` / Import `422` | Message-only Error Banner Alert (`#FFFFFF`, `4px #B00020` left bar, no heading/badge) | Top of `#project-form` or Excel Import Modal |

---

## Component States
- **Loading / Disabled:** `Set` disables on Planned Date Range until both dates are chosen; Phase Up/Down buttons disable at list boundaries; Save button shows `"Saving..."` and `disabled`.
- **Empty:** Actual Date Range (Edit mode) shows resting floating label when empty; `0` phases shows `"No phases added."` muted copy.
- **Read-Only (`Viewer / Executive`):** Continues displaying auto-calculated `Project % Progress` and borderless `MM/DD/YYYY – MM/DD/YYYY` / `MM/DD/YYYY – Ongoing` dates in Read-Only Detail view, and receives Pattern #3 Toasters on Excel Export / Empty Export warnings.

---

## Accessibility (WCAG 2.1 AA)
- **Keyboard & Focus:**
  - Calendar popover (`role="dialog"`, `aria-modal="false"`, `aria-label="Select Planned/Actual Date Range"`) supports `Tab` cycling through Month/Year `< ▾ >`, active grid day, and footer buttons; `ArrowLeft`/`ArrowRight` (±1 day) and `ArrowUp`/`ArrowDown` (±7 days) navigate days seamlessly across month boundaries; `Enter`/`Space` selects focused day; `Escape` invokes `Cancel` and returns focus to the trigger without closing the parent drawer.
- **ARIA & Screen Reader:**
  - Calendar day grid uses `role="grid"`, weekday headers `role="columnheader"`, day buttons `aria-label="December 23, 2026"` + `aria-selected="true|false"`.
  - Phase `% Progress` error links via `aria-describedby` + `aria-invalid="true"` + `role="alert"`.
  - Pattern #3 Alerts keep `role="alert"` (`aria-live="assertive"`) for Error/Warning and `role="status"` (`aria-live="polite"`) for Success/Info, with `aria-label="Dismiss alert"` on Toaster `×`.
- **Contrast:** `#FFFFFF` on `#5236AB` (`7.9:1`), `#333333` on `#E6E3F3` (`9.9:1`), `#333333` on `#FFFFFF` (`12.6:1`), `#B00020` on `#FFFFFF` (`7.3:1`) — all exceed WCAG AA.

---

## Responsive Behavior
- **Desktop (`>= 992px`) & Tablet (`768px – 991px`):** `.phase-card` renders the 3-track CSS Grid (`32px 1fr 88px; column-gap: 8px;`) preserving exact vertical alignment between `Phase Name` ↔ `Planned Date Range` (left) and `% Progress` ↔ `Actual Date Range` / `Planned Date Range` (right); Calendar popover `312px` wide with smart `.flip-up` / `.align-right`.
- **Mobile (`< 576px`):** `.phase-card` collapses cleanly to single-column stacked flex/grid (`grid-template-columns: 1fr;`), Project Details stacks `1fr`, Calendar popover clamps to `min(312px, calc(100vw - 32px))`, and Top-Right Toaster stack spans `left: 16px; right: 16px; width: auto; top: 72px;`.

---

## Open Questions / Conflicts
None.

---

## Handoff
- **Next Role:** **Planner Agent** *(Feasibility check — Task `T-02` — before Developer execution of `T-03`, `T-04`, `T-05`)*
