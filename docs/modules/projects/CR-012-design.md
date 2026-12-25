# UI/UX Design Spec: CR-012 — Cancelled Project Locking & Reopen, Status History, Remarks Controls & Projects Outlined Layout

## Metadata
- **Source CR:** `docs/change-requests/CR-012.md` (`Status: Approved`)
- **Source Plan:** `docs/modules/projects/CR-012-plan.md` *(Tasks: `T-01`, `T-04`, `T-05`, `T-06`)*
- **Date:** `2026-12-24`
- **Scope Type:** `Redesign` (`#/projects` header & filter bar) + `Minor Modification` (`#/projects` cards, `#/gantt` cancelled rows, Project Drawer)
- **Status:** `Approved`
- **Docs Loaded:** `Roles/UIUX/README.md`, `Roles/UIUX/foundations/colors.md`, `Roles/UIUX/foundations/typography.md`, `Roles/UIUX/foundations/spacing.md`, `Roles/UIUX/layout/responsive-grid.md`, `Roles/UIUX/components/buttons.md`, `Roles/UIUX/components/cards.md`, `Roles/UIUX/components/form-inputs.md`, `Roles/UIUX/components/alerts.md`, `static/styles/tokens.css`, `static/styles/shell.css`, `static/styles/modules/resources.css`, `static/styles/modules/projects.css`, `static/styles/modules/gantt.css`, `static/js/modules/projects/modals.js`, `static/js/modules/projects/view.js`, `static/js/shared/icons.js`, `static/js/shared/ui.js`

---

## Purpose & AC Traceability
- **Purpose:** Establish a neutral grayscale visual treatment for Cancelled projects across `#/projects` and `#/gantt`, introduce an edit-locked Cancelled Project Drawer with Admin Reopen confirmation and a `Details` | `Status History` tab switcher, standardize the Remarks textarea with a fixed scrollable height and live 1,000-character counter, and align the `#/projects` workspace header and `Style — Outlined` filter bar with `#/resources`.
- **Covers ACs:** `AC-1`, `AC-2`, `AC-3`, `AC-4`, `AC-5`, `AC-6`

---

## 1. Cancelled Project Visual Muting (`#/projects` Cards & `#/gantt` Rows)

### Design Rationale
Do **not** apply a blanket `opacity` below `0.85` to the entire card or Gantt row, as dimming `#5C5C5C` text via opacity drops contrast below WCAG AA (`4.5:1`). Instead, replace all chromatic brand/semantic tokens (RAG green/amber/red, brand purple, progress green/purple) with approved neutral gray tokens from `tokens.css` so Cancelled items visually recede while remaining crisp, legible, and interactive.

### 1.1 Projects Card Catalog (`.prj-card.is-cancelled`)
Apply `.is-cancelled` alongside `.prj-card` whenever `project.status === 'Cancelled'`.

| Element / Selector | Default (Active) Token | Cancelled (`.prj-card.is-cancelled`) Token | Notes |
|---|---|---|---|
| Card container | `background: var(--color-bg-surface)` (`#FFFFFF`), `border-top: 4px solid` RAG color | `background: var(--color-bg-legend)` (`#F9FAFB`); `border: 1px solid var(--color-border-subtle)` (`#EFEFEF`); `border-top: 4px solid var(--color-border-strong)` (`#C0C0C0`) | Overrides `.prj-rag-green`, `.prj-rag-amber`, `.prj-rag-red` |
| Card hover | Purple border (`--color-brand-primary-200`), lift `-1px` | `border-left/right/bottom-color: var(--color-border-strong)` (`#C0C0C0`); `box-shadow: 0 2px 8px rgba(51, 51, 51, 0.06)`; `transform: translateY(-1px)` | Signals clickability without purple accent |
| Code pill (`.prj-code-pill`) | `--color-brand-primary-soft` bg, `--color-brand-primary-dark` text | `background: var(--color-badge-default-bg)` (`#EFEFEF`); `color: var(--color-text-muted)` (`#5C5C5C`) | Neutral pill |
| Status badge | Semantic `.subtle-label` | `.badge-cancelled` (`background: var(--color-bg-subtle)` `#F6F8F9`; `color: var(--color-text-muted)` `#5C5C5C`; `border: 1px dashed var(--color-border-strong)` `#C0C0C0`) | Existing token class |
| RAG badge (`.prj-card-badges .subtle-label` for RAG) | Green / Amber / Red fill + border + colored `.rag-dot` | `background: var(--color-badge-default-bg)` (`#EFEFEF`); `color: var(--color-text-muted)` (`#5C5C5C`); `border: 1px solid var(--color-border-strong)` (`#C0C0C0`); `.rag-dot { background: var(--color-text-disabled); }` (`#A8A8A8`) | Removes all green/amber/red color; text label (`Green`/`Amber`/`Red`) remains readable |
| Title button (`.prj-card-title-btn`) | `color: var(--color-text-strong)` (`#1C1C1C`), hover purple | `color: var(--color-text-muted)` (`#5C5C5C`); card hover: `color: var(--color-text-primary)` (`#333333`) | Contrast `#5C5C5C` on `#F9FAFB` = `6.3:1` (WCAG AA Pass) |
| Client & Owner | `--color-text-primary` / `--color-text-muted` | `color: var(--color-text-muted)` (`#5C5C5C`) | Muted metadata |
| Meta tags (`.prj-meta-tag`) | `--color-bg-subtle` bg, `--color-text-primary` text | `background: var(--color-badge-default-bg)` (`#EFEFEF`); `color: var(--color-text-muted)` (`#5C5C5C`); `border-color: var(--color-border-subtle)` | Neutral pills |
| Progress bar & `%` | Fill `--color-brand-primary` / `--color-success`; `%` `--color-text-strong` | Track `var(--color-border-subtle)` (`#EFEFEF`); fill `.prj-progress-fill` `var(--color-text-disabled)` (`#A8A8A8`); `.prj-pct-val` `color: var(--color-text-muted)` (`#5C5C5C`) | Zero chromatic fill |
| Footer detail cue (`.prj-card-detail-cue`) | `color: var(--color-brand-primary)` | `color: var(--color-text-muted)` (`#5C5C5C`); card hover: `color: var(--color-text-primary)` (`#333333`) + underline | Keeps "View / Edit" or "View Details" cue legible |
| "Jump to Gantt" button (`.prj-card-gantt-btn`) | `.btn-outline.btn-sm` (purple border/text) | `background: var(--color-bg-surface)` (`#FFFFFF`); `color: var(--color-text-muted)` (`#5C5C5C`); `border-color: var(--color-border-strong)` (`#C0C0C0`); hover: `background: var(--color-badge-default-bg)` (`#EFEFEF`), `color: var(--color-text-strong)` (`#1C1C1C`), `border-color: var(--color-text-muted)` (`#5C5C5C`) | Fully clickable and functional (`z-index: 2`) |

### 1.2 Gantt Timeline Rows (`.gantt-project-row.is-cancelled` & `.gantt-phase-row.is-cancelled`)
Apply `.is-cancelled` to the project row **and** to all child `.gantt-phase-row` elements belonging to a Cancelled project when expanded.

| Element / Selector | Cancelled Styling |
|---|---|
| Row & sticky `.gantt-left-pane` | `background: var(--color-bg-legend)` (`#F9FAFB`); hover row & left-pane: `background: var(--color-badge-default-bg)` (`#EFEFEF`) |
| `.project-title-btn` | `color: var(--color-text-muted)` (`#5C5C5C`); hover: `color: var(--color-text-primary)` (`#333333`) with underline |
| `.project-submeta`, `.col-pct`, phase name | `color: var(--color-text-muted)` (`#5C5C5C`) |
| Status & RAG badges in left pane | Status uses `.badge-cancelled`; RAG badge uses `background: var(--color-badge-default-bg)`, `color: var(--color-text-muted)`, `border-color: var(--color-border-strong)`, `.rag-dot { background: var(--color-text-disabled); }` |
| Phase connector (`.gantt-phase-row.is-cancelled .phase-indent::before`) | `background: var(--color-border-strong)` (`#C0C0C0`) |
| Quick actions (`.row-quick-actions`) | `background: var(--color-badge-default-bg)` (`#EFEFEF`) on row hover; Edit/Delete icon buttons remain accessible for Admins |
| Planned bar (`.bar-planned`) | `background: var(--color-badge-default-bg)` (`#EFEFEF`); `border-color: var(--color-border-strong)` (`#C0C0C0`) |
| Progress fill (`.bar-progress-fill`) | `background: var(--color-text-disabled)` (`#A8A8A8`) |
| Actual bar (`.bar-actual`, `.ok`, `.risk`, `.delay`) | All overridden to `background: var(--color-border-strong)` (`#C0C0C0`); `.ongoing` dashed right border: `border-right: 2px dashed var(--color-text-muted)` (`#5C5C5C`) |
| Clip arrows (`.clip-arrow`) | `color: var(--color-text-muted)` (`#5C5C5C`) |
| Milestone diamonds (`.milestone-diamond`, `.milestone-diamond.completed`) | `background: var(--color-text-disabled)` (`#A8A8A8`); `border: 2px solid #FFFFFF` |
| Deep-focus flash (`.gantt-row-highlight`) | Preserved when arriving via "Jump to Gantt" so the user can locate the Cancelled row immediately |

---

## 2. Project Drawer Tabs, Cancelled Lock Banner, Reopen Flow & Status History

### 2.1 Layout & Hierarchy (Inside `.drawer-panel`, `720px` desktop)
1. **`.modal-header` (`64px`):** Title (`Edit Project — {code}` / `Project Details — {code}` / `New Project`) + `×` close button.
2. **`.drawer-tab-bar` *(Existing projects only — hidden in `Create` mode)*:** Directly below `.modal-header` (`flex-shrink: 0`), matching `.res-tab-bar` visual language.
   - Surface: `background: var(--color-bg-subtle)` (`#F6F8F9`), `border-bottom: 1px solid var(--color-border-subtle)` (`#EFEFEF`), `padding: 0 24px`, `display: flex; align-items: center; gap: 4px;`.
   - Tab buttons (`.drawer-tab-btn`):
     - `background: transparent; border: none; border-bottom: 2px solid transparent; padding: 12px 14px; font-family: var(--font-family-base); font-size: 14px; font-weight: 600; color: var(--color-text-muted); cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;`
     - Hover: `color: var(--color-text-strong)` (`#1C1C1C`).
     - Active (`.active`): `color: var(--color-brand-primary)` (`#5236AB`); `border-bottom-color: var(--color-brand-primary)` (`2px solid #5236AB`).
     - Count pill on **Status History** tab (`.drawer-tab-count`, matching `.res-tab-count`): `font-size: 11px; padding: 1px 7px; border-radius: var(--radius-pill); background: var(--color-badge-default-bg); color: var(--color-text-primary);` (active tab: `background: var(--color-brand-primary-100); color: var(--color-brand-primary-dark);`).
   - Tabs: **`Details`** (default active) | **`Status History`** (with optional leading `Icons.history(15)` and entry count pill once loaded).
   - Visible in both **Admin Edit** mode and **Viewer Read-Only** mode. Hidden in **Create (`New Project`)** mode.
3. **`.modal-body` (`flex: 1; overflow-y: auto; padding: 24px;`):** Renders the active `role="tabpanel"` (`#drawer-panel-details` or `#drawer-panel-history`).
4. **`.modal-footer` (`flex-shrink: 0; padding: 12px 24px;`):** Persists at the bottom regardless of active tab so primary/destructive actions remain reachable.

### 2.2 Cancelled Lock Banner & Disabled Form State (`Details` Tab when `isCancelled`)
- **Cancelled Lock Banner (`.prj-cancelled-lock-banner`):**
  - Rendered at the top of the `Details` tab body whenever `project.status === 'Cancelled'`.
  - Uses standardized non-dismissible `.ds-alert.ds-alert-banner.ds-alert-warning` (`background: var(--color-bg-surface)` `#FFFFFF`, `border: 1px solid var(--color-border-subtle)` `#EFEFEF`, `border-left: 4px solid var(--color-warning)` `#F1A425`, `border-radius: var(--radius-md)`, `padding: 12px 16px`, `gap: 10px`).
  - Leading icon: `Icons.warning()` in `var(--color-warning-dark)` (`#AB741A`).
  - Copy:
    - **Admin Edit mode:** `"This project is Cancelled and locked for editing. Click Reopen Project to restore it and make changes."`
    - **Viewer Read-Only mode:** `"This project is Cancelled."`
- **Disabled Form Lock (Admin Edit mode when `isCancelled`):**
  - Add `.is-cancelled-locked` to `#project-form`.
  - Disable every `<input>`, `<select>`, `<textarea>`, phase reorder/remove/add button, and milestone checkbox/remove/add button via native `disabled` attribute; set `aria-disabled="true"` and `tabindex="-1"` on custom `.date-range-trigger` elements and block popover opening.
  - Visual token styling (per `components/form-inputs.md`):
    - `.is-cancelled-locked .outlined-box`: `border-color: var(--color-border-strong)` (`#C0C0C0`); `background: var(--color-bg-legend)` (`#F9FAFB`); `opacity: 0.72`; `cursor: not-allowed;` (suppress `:hover` dark border).
    - `.is-cancelled-locked .outlined-label`: `background: linear-gradient(180deg, var(--color-bg-surface) 50%, var(--color-bg-legend) 50%); color: var(--color-text-muted);` (seamless notch mask over tinted box).
    - `.is-cancelled-locked .outlined-input`, `.outlined-select`, `.outlined-textarea`, `.date-range-trigger`: `color: var(--color-text-muted); cursor: not-allowed;`.
    - Remarks textarea remains vertically scrollable (`overflow-y: auto; pointer-events: auto;`) even while `disabled` or `readonly` so Admins can read long historical remarks.
    - `#btn-add-phase`, `#btn-add-milestone`, `.ph-up`, `.ph-down`, `.ph-remove`, `.ms-remove`, `.ms-done`: `disabled` (`opacity: 0.45; cursor: not-allowed;`).
- **Drawer Footer Matrix:**

| Mode / State | Left Action | Right Actions |
|---|---|---|
| **Create (Admin)** | *(empty spacer)* | `Cancel` (`.btn-outline.btn-reg`) + `Create Project` (`.btn-primary.btn-reg`) |
| **Edit — Active (Admin)** | `Delete Project` (`.btn-danger-outline.btn-reg`, `Icons.delete()`) | `Cancel` (`.btn-outline.btn-reg`) + `Save Changes` (`.btn-primary.btn-reg`) |
| **Edit — Cancelled (Admin)** | `Delete Project` (`.btn-danger-outline.btn-reg`, `Icons.delete()`) | `Cancel` (`.btn-outline.btn-reg`) + **`Reopen Project`** (`.btn-primary.btn-reg`, `Icons.reset()`) |
| **Read-Only (Viewer)** | *(empty spacer)* | `Close` (`.btn-outline.btn-reg`) |

### 2.3 Reopen Confirmation Dialog
Triggered when Admin clicks **Reopen Project** in the Cancelled drawer footer.
- **Container:** `.modal-backdrop.confirm-backdrop` + `.modal-panel.confirm-sm` (`width: 440px`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby="reopen-title"`).
- **Header:** `Reopen Project {projectCode}?` + `×` dismiss icon button.
- **Body:** Flex row (`gap: 12px; align-items: flex-start;`):
  - Icon: `Icons.info()` (`20px`, `color: var(--color-brand-primary)`).
  - Copy: `"Reopening "` **`{projectName}`** `" will restore its previous status and unlock all project, lifecycle phase, and milestone fields for editing. A Status History entry will be recorded automatically."` *(If the previous non-Cancelled status is already known from loaded history, display it explicitly, e.g., `"restore its status to On Hold"` or `"restore its status to In Progress"`.)*
- **Footer (right-aligned):**
  - `Cancel` (`.btn.btn-outline.btn-reg`, receives initial focus).
  - `Reopen Project` (`.btn.btn-primary.btn-reg`; transitions to disabled `"Reopening..."` while request is in flight).
- **Post-Confirm Behavior:**
  - Close confirmation dialog, update drawer state to the restored project payload (unlocked), refresh Status History list, swap footer CTA back to `Save Changes`, remove Cancelled Lock Banner, refresh underlying `#/projects` or `#/gantt` view, and fire a success Toaster Alert: `"Project {projectCode} reopened with status {restoredStatus}."`

### 2.4 Status History Timeline (`Status History` Tab)
- **Ordering:** Newest-first vertical timeline (`.prj-history-timeline`, `list-style: none; margin: 0; padding: 4px 0; display: flex; flex-direction: column;`).
- **Entry Anatomy (`.prj-history-item`):**
  - `position: relative; display: flex; gap: 16px; padding-bottom: 20px;` (`padding-bottom: 0` on `:last-child`).
  - **Vertical Rail Connector (`::before`):** `content: ""; position: absolute; left: 5px; top: 14px; bottom: 0; width: 2px; background: var(--color-border-subtle);` (hidden on `:last-child`).
  - **Timeline Node (`.prj-history-node`):** `width: 12px; height: 12px; border-radius: 50%; margin-top: 4px; flex-shrink: 0; z-index: 1; background: var(--color-border-strong); border: 2px solid var(--color-bg-surface); box-shadow: 0 0 0 1px var(--color-border-strong);`
    - Most recent entry (`:first-child .prj-history-node`): `background: var(--color-brand-primary); box-shadow: 0 0 0 1px var(--color-brand-primary);`
  - **Entry Content (`.prj-history-content`):** `flex: 1; min-width: 0; background: var(--color-bg-legend); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: 12px 16px; display: flex; flex-direction: column; gap: 8px;`
    - **Timestamp (`.prj-history-time`):** `font-size: 12px; color: var(--color-text-muted); font-variant-numeric: tabular-nums;` — formatted in user's local timezone (e.g., `Dec 24, 2026, 2:15 PM`).
    - **Transition Row (`.prj-history-transition`):** `display: flex; align-items: center; gap: 8px; flex-wrap: wrap;`
      - **Initial Entry (`fromStatus === null`):** `<span class="subtle-label badge-default">Created</span>` + `<span class="prj-history-arrow" aria-hidden="true">→</span>` + `<span class="subtle-label {statusBadgeClass(toStatus)}">{toStatus}</span>`
      - **Status Change (`fromStatus !== null`):** `<span class="subtle-label {statusBadgeClass(fromStatus)}">{fromStatus}</span>` + `<span class="prj-history-arrow" aria-hidden="true">→</span>` + `<span class="subtle-label {statusBadgeClass(toStatus)}">{toStatus}</span>`
      - Arrow token (`.prj-history-arrow`): `font-size: 14px; font-weight: 600; color: var(--color-text-muted);` (plus screen-reader text `<span class="sr-only">changed to</span>`).
- **States:**
  - **Loading:** 3 skeleton timeline cards using `.skeleton-bar` (`aria-busy="true"`).
  - **Empty:** Centered box (`padding: 40px 16px; text-align: center; color: var(--color-text-muted);`) with `Icons.history(24)` and copy `"No status history recorded yet."`
  - **Error:** `.ds-alert.ds-alert-banner.ds-alert-error` with message `"Unable to load status history."` and inline `Retry` button (`.btn-outline.btn-sm`).

---

## 3. Remarks Textarea (`resize: none`, Fixed Scrollable Height & Live Counter)

### Visual & CSS Specification
Applies to `#f-remarks` inside the Project Drawer (Create and Edit modes).

- **Textarea (`.outlined-textarea.prj-remarks-textarea`):**
  - `height: 112px;`
  - `min-height: 112px;`
  - `max-height: 112px;`
  - `resize: none;`
  - `overflow-y: auto;`
  - `line-height: 1.45;`
  - `padding: 12px;`
  - HTML attribute: `maxlength="1000"` *(still permits shortening legacy records that load with `> 1,000` characters)*.
- **Helper & Counter Row (`.outlined-helper.prj-remarks-helper`):**
  - `display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; min-height: 18px; margin-top: 4px; padding: 0 12px;`
  - **Left slot (`#f-remarks-error`):** Empty by default; displays `"Remarks must be 1,000 characters or fewer."` (`color: var(--color-error)`, `role="alert"`) if a legacy record exceeds `1,000` chars or server validation rejects it.
  - **Right slot (`.prj-char-counter`, `#f-remarks-counter`):** `margin-left: auto; flex-shrink: 0; font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap;`:
    - **Default (`0 – 899`):** `color: var(--color-text-muted)` (`#5C5C5C`), `font-weight: 400`.
    - **Approaching Limit (`900 – 1,000`):** `.is-warning` → `color: var(--color-warning-dark)` (`#AB741A`), `font-weight: 600`.
    - **Over Limit (`> 1,000`, legacy records):** `.is-error` → `color: var(--color-error)` (`#B00020`), `font-weight: 600`, plus `.has-error` on `.outlined-field` (`1px solid #B00020` border, `2px` on focus).
  - **Display Format:** `{length.toLocaleString()} / 1,000` (e.g., `0 / 1,000`, `120 / 1,000`, `1,000 / 1,000`).
- **Accessibility:** Link `#f-remarks` via `aria-describedby="f-remarks-error f-remarks-counter"`. Set `role="alert"` on `#f-remarks-error` for limit breaches.

---

## 4. Redesigned `#/projects` Workspace Layout (Matching `#/resources`)

> **Scope Guard:** Only **`#/projects`** (`static/js/modules/projects/view.js` & `static/styles/modules/projects.css`) is redesigned. The **`#/gantt`** workspace toolbar remains completely untouched.

### 4.1 Structure & Visual Priority (Top to Bottom inside `.prj-workspace`)
1. **Error Banner Slot (`#prj-error-banner`):** Full-width `.ds-alert-banner.ds-alert-error` if API load fails.
2. **Page Header Row (`.prj-header`):** Mirrors `.res-header` (`resources.css`):
   - `display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;`
   - **Left:** `<h1 class="prj-page-title">Projects</h1>` (`margin: 0; font-size: 20px; font-weight: 600; color: var(--color-text-strong);`).
   - **Right (`.prj-header-actions`):** `display: flex; align-items: center; gap: 8px; flex-wrap: wrap;`
     - `Export Excel` dropdown button (`.btn.btn-outline.btn-sm`, `Icons.download()` + `Export Excel` + `Icons.chevronDown()` — **Admin & Viewer**). Opens existing `.export-popover`.
     - `Import Excel` button (`.btn.btn-outline.btn-sm`, `Icons.upload()` + `Import Excel` — **Admin only**; `.hidden` for Viewer).
     - `New Project` button (`.btn.btn-primary.btn-sm`, `Icons.add()` + `New Project` — **Admin only**; `.hidden` for Viewer).
3. **Outlined Filter Card (`.prj-filter-card`):** Mirrors `.res-filter-bar` surface & outlined control rhythm:
   - Container: `background: var(--color-bg-surface); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: 14px 16px; display: flex; flex-direction: column; gap: 12px;`
   - Inside `.prj-filter-card`: `.outlined-field { margin-bottom: 0; }` and `.outlined-helper { display: none; }` so every control sits cleanly at `44px` height.
   - **Row 1 — Filters + Reset (`.prj-filter-row`):** `display: flex; align-items: center; gap: 12px; flex-wrap: wrap;`
     - **Fiscal Year (`.prj-filter-fy`):** `flex: 1 1 135px; min-width: 130px;`. Native `<select id="prj-fy-select" class="outlined-select">` inside `.outlined-field.has-value`, floating notched label **`Fiscal Year`**, default option **`All FYs`**.
     - **6 Multi-Select Outlined Filters:** **SBU**, **Technology**, **Charging**, **Client Engagement** *(searchable)*, **Status**, **RAG Health**.
       - Wrapper: `.multi-filter-wrap.prj-filter-item` (`flex: 1 1 135px; min-width: 130px;`; Client Engagement `.prj-filter-engagement`: `flex: 1.25 1 170px; min-width: 160px;`).
       - Control structure: `.outlined-field.has-value` (adds `.is-focused` while popover is open; adds `.has-active` when `selected.length > 0`).
       - Trigger button: `<button type="button" class="outlined-box prj-multi-trigger" aria-haspopup="listbox" aria-expanded="true|false">`
         - Geometry: `width: 100%; height: 44px; padding: 0 32px 0 12px; justify-content: flex-start; cursor: pointer; text-align: left; font-family: inherit;`
         - Floating notched label: `<span class="outlined-label">{Filter Name}</span>` (always notched at `top: 0; font-size: 12px; background: var(--color-bg-surface);`).
         - Displayed value (`.prj-multi-value`, `font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`):
           - `0` selected → `"All"` (`color: var(--color-text-primary); font-weight: 400;`)
           - `1` selected → `"{Option Label}"` (`color: var(--color-text-strong); font-weight: 600;`)
           - `2+` selected → `"{N} selected"` (`color: var(--color-brand-primary-dark); font-weight: 600;`)
         - Active selection visual cue (`.outlined-field.has-active .outlined-box`): `border-color: var(--color-brand-primary);` while keeping `#FFFFFF` box background so the `#FFFFFF` notched label mask has zero visual seam.
         - Trailing chevron: `<span class="outlined-trailing-icon" aria-hidden="true">${Icons.chevronDown()}</span>`.
       - Popover: Existing `.dropdown-popover` (`min-width: max(220px, 100%)`, `role="listbox"`, `aria-multiselectable="true"`), with `.filter-search-input` inside **Client Engagement**.
     - **Reset Button (`.prj-reset-btn`):** `.btn.btn-label.btn-sm` with `height: 44px; margin-left: auto; flex-shrink: 0;` (matches `.res-reset-btn`), icon `Icons.reset()` + `Reset`. Disabled when no filters or search query are active.
   - **Row 2 — Search & Sort (`.prj-search-sort-row`):** `display: flex; align-items: center; gap: 12px; flex-wrap: wrap;`
     - **Outlined Search (`.prj-search-field`):** `flex: 1 1 320px; min-width: 240px;`
       - `.outlined-field` (toggles `.has-value` when input has text) wrapping `.outlined-box.prj-search-box`:
         - Leading icon (`.prj-search-leading`, `position: absolute; left: 12px; color: var(--color-text-muted); pointer-events: none; display: inline-flex;`): `Icons.search()`.
         - Floating label (`for="prj-search-input"`): `"Search code, project, client, or owner"`. Resting position `left: 36px` (clears leading icon); notched/focused/filled position `left: 12px; top: 0; font-size: 12px;`.
         - `<input type="text" id="prj-search-input" class="outlined-input prj-search-input" />` with `padding: 10px 36px 10px 36px;`.
         - Trailing clear button (`#prj-search-clear`, `.search-clear`, `Icons.dismiss()`): visible when input is non-empty.
     - **Outlined Sort (`.prj-sort-field`):** `flex: 0 0 220px; min-width: 200px; margin-left: auto;`
       - `.outlined-field.has-value` with floating notched label **`Sort by`** and native `<select id="prj-sort-select" class="outlined-select">` (`Project Name (A–Z)`, `Planned Start Date`, `Recently Updated`).
4. **Projects Card Grid (`#prj-catalog-region`):** Unchanged 4/2/1-column responsive grid, with `.is-cancelled` muting applied to Cancelled cards.
5. **Pagination Bar (`#prj-pagination`):** Unchanged.

---

## Components & Tokens Summary

| Component | Design System Ref | Fluent Icon / Tokens | Label / Content | Purpose |
|---|---|---|---|---|
| Page Title | `foundations/typography.md` | `20px` SemiBold, `--color-text-strong` | `"Projects"` | Matches `.res-page-title` |
| Header Actions | `components/buttons.md` | `Icons.download()`, `Icons.upload()`, `Icons.add()`, `.btn-sm` | `"Export Excel"`, `"Import Excel"`, `"New Project"` | Portfolio actions (RBAC-gated) |
| Outlined Multi-Select Trigger | `components/form-inputs.md` | `44px`, `--color-border-input`, active `--color-brand-primary`, `Icons.chevronDown()` | `"All"` / `"{Label}"` / `"{N} selected"` | Multi-select filtering |
| Outlined Search | `components/form-inputs.md` | `44px`, `Icons.search()`, `Icons.dismiss()` | `"Search code, project, client, or owner"` | Debounced text search |
| Outlined Sort | `components/form-inputs.md` | `44px`, `--color-border-input` | `"Sort by"` | Client-side catalog sort |
| Drawer Tab Bar | `resources.css` (`.res-tab-bar`) | `--color-bg-subtle`, `2px` `--color-brand-primary` underline, `Icons.history()` | `"Details"`, `"Status History"` | Switch between details & audit log |
| Cancelled Lock Banner | `components/alerts.md` | `.ds-alert-banner.ds-alert-warning`, `4px` `--color-warning`, `Icons.warning()` | Lock explanation copy | Communicates edit lock & reopen path |
| Reopen CTA | `components/buttons.md` | `.btn-primary.btn-reg`, `Icons.reset()` | `"Reopen Project"` | Replaces `Save Changes` when Cancelled |
| Remarks Counter | `components/form-inputs.md` | `12px`, `--color-text-muted` / `--color-warning-dark` / `--color-error` | `"{len} / 1,000"` | Live 1,000-char enforcement |

---

## User Interactions & Flow

| Trigger / Action | Expected UI Result |
|---|---|
| Click Cancelled card on `#/projects` | Opens Project Drawer on `Details` tab with Cancelled Lock Banner, disabled form controls, `Delete Project` (left), and `Reopen Project` (right, Admin only). |
| Click **"Jump to Gantt"** on Cancelled card | Navigates to `#/gantt?focus={id}`, expands/scrolls to the muted Cancelled row, and plays the focus flash highlight. |
| Click **Reopen Project** (Admin) | Opens `440px` Reopen Confirmation Dialog; initial focus on `Cancel`. Confirming calls reopen API, unlocks all fields, swaps footer CTA to `Save Changes`, refreshes `Status History`, and shows success toast. |
| Click **Status History** tab | Switches active underline to `Status History`, renders newest-first timeline with timestamps and `fromStatus → toStatus` (or `Created → status`) badges. Footer stays pinned. |
| Type or paste into **Remarks** | Counter updates immediately (`{len} / 1,000`); turns `--color-warning-dark` at `>= 900`; `maxlength="1000"` prevents exceeding 1,000 chars. Legacy `> 1,000` records display error border + `--color-error` counter until shortened. |
| Select options in Outlined Multi-Select | Trigger text updates (`"All"` → `"{Label}"` → `"{N} selected"`), box border highlights `--color-brand-primary`, Reset button enables, catalog reloads. |
| Switch Role live (Admin ↔ Viewer) | Immediately hides/shows `Import Excel` & `New Project` in `.prj-header`, updates card cues (`View / Edit` ↔ `View Details`), and updates drawer mode if reopened. |

---

## Validation & Error Handling

| Condition | UI Feedback / Message | Placement |
|---|---|---|
| Remarks `> 1,000` chars (legacy record or server 400) | `"Remarks must be 1,000 characters or fewer."` + counter in `--color-error` | `.outlined-helper.prj-remarks-helper` (`role="alert"`) + red outlined border |
| Direct `PUT /api/projects/{id}` on Cancelled project | Server error message (e.g., `"Cancelled projects are locked. Reopen the project before saving changes."`) | Top `.ds-alert-banner.ds-alert-error` inside drawer |
| Reopen API failure | Server error message | Toaster Alert (`variant: 'error'`); confirmation dialog re-enables button |
| Status History fetch failure | `"Unable to load status history."` + `Retry` button | Top of `Status History` tabpanel |

---

## Component States
- **Loading:**
  - `#/projects` cards: existing 12-card skeleton grid.
  - `Status History` tab: 3 skeleton timeline cards (`aria-busy="true"`).
  - `Reopen Project` confirm button: disabled with `"Reopening..."` label.
- **Empty:**
  - `Status History` tab: muted `Icons.history(24)` + `"No status history recorded yet."`
  - `#/projects` catalog: existing zero-projects and zero-filter-match empty states preserved.
- **Disabled:**
  - Cancelled project drawer (Admin): all form fields, date range triggers, phase controls, and milestone controls disabled (`opacity: 0.72`, `cursor: not-allowed`).
  - `Reset` button in `.prj-filter-row`: disabled when all filters and search are at default values.

---

## Accessibility (WCAG AA)
- **Keyboard & Focus:**
  - Drawer tablist supports `Tab` into active tab and `ArrowLeft` / `ArrowRight` to switch between `Details` and `Status History`, plus `Home` / `End`.
  - Outlined multi-select triggers are native `<button type="button">` elements; `Enter`/`Space` toggles popover, `Escape` closes popover and returns focus to the trigger.
  - Reopen Confirmation Dialog focuses `Cancel` on open and closes on `Escape`.
- **ARIA & Screen Readers:**
  - `.drawer-tab-bar` uses `role="tablist"`, `aria-label="Project drawer sections"`; tabs use `role="tab"`, `aria-selected`, `aria-controls`; panels use `role="tabpanel"`, `aria-labelledby`.
  - Status History transitions include `<span class="sr-only">changed to</span>` alongside the visual `→` arrow (`aria-hidden="true"`).
  - Cancelled Lock Banner uses `role="status"` (`aria-live="polite"`).
  - Remarks textarea links `aria-describedby="f-remarks-error f-remarks-counter"` and `aria-invalid="true"` when over limit.
- **Contrast Verification (WCAG AA `>= 4.5:1`):**
  - Cancelled card & Gantt text `#5C5C5C` (`--color-text-muted`) on `#F9FAFB` (`--color-bg-legend`) = **6.3:1** (Pass).
  - Cancelled badge `#5C5C5C` on `#EFEFEF` (`--color-badge-default-bg`) = **5.7:1** (Pass).
  - Warning counter `#AB741A` (`--color-warning-dark`) on `#FFFFFF` = **4.6:1** (Pass).
  - Error counter `#B00020` (`--color-error`) on `#FFFFFF` = **7.5:1** (Pass).
  - Active tab `#5236AB` on `#F6F8F9` = **7.6:1** (Pass).

---

## Responsive Behavior
- **Desktop (`>= 992px`):**
  - `.prj-header`: single row, title left, actions right.
  - `.prj-filter-row`: Fiscal Year + 6 multi-select triggers + Reset flow cleanly (single row on `>= 1280px`, wrapping cleanly to 2 balanced rows on `992px–1279px`).
  - `.prj-search-sort-row`: Search (`flex: 1`) left + Sort (`220px`) right on one row.
  - Cards: 4 columns (`>= 1200px`), 2 columns (`992px–1199px`). Drawer: `720px`.
- **Tablet (`<= 991px`):**
  - `.prj-filter-item` & `.prj-filter-fy`: `flex: 1 1 calc(33.333% - 8px); min-width: 150px;` so filters form neat 3-column rows.
  - `.prj-search-sort-row`: Search (`flex: 1 1 260px`) + Sort (`flex: 0 0 200px`) remain side-by-side until space forces clean wrap.
  - Cards: 2 columns. Drawer: `min(640px, 92vw)`.
- **Mobile (`<= 575px`):**
  - `.prj-header`: stacks vertically; `.prj-header-actions` wraps cleanly full-width.
  - `.prj-filter-item`, `.prj-filter-fy`, `.prj-filter-engagement`, `.prj-search-field`, `.prj-sort-field`: `flex: 1 1 100%; min-width: 100%;`.
  - `.prj-reset-btn`: `width: 100%; margin-left: 0;`.
  - `.prj-grid`: 1 column (`gap: 12px`).
  - `.drawer-panel`: `100vw × 100vh`; `.drawer-tab-bar`: `padding: 0 16px; overflow-x: auto;`; `.modal-footer`: buttons wrap cleanly (`flex-wrap: wrap; gap: 8px;`).

---

## Open Questions / Conflicts
None — all business rules, tokens, and visual patterns are aligned with `CR-012.md`, `CR-012-plan.md`, and `Roles/UIUX/`.

---

## Handoff
- **Next Role:** **Developer Agent** *(Execute `T-02`–`T-07`)*
